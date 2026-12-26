import json
import os
from pathlib import Path
import openpyxl

base = Path(__file__).resolve().parents[2] / "Referentes"
out = Path(os.environ.get("TEMP", ".")) / "munay-poa-etl"
out.mkdir(parents=True, exist_ok=True)

def val(row, names):
    for name in names:
        x = row.get(name)
        if x is not None and str(x).strip():
            return x
    return None

def truth(x):
    return str(x or "").strip().lower() in {"si", "sí", "true", "1", "yes", "completado", "finalizado"}

def output_record(raw, source, sheet, line):
    code = val(raw, ["CÓDIGO", "Codigo", "Código", "Codigo snicpli ", "Codigo 2022 febrero "])
    if isinstance(code, float) and code.is_integer():
        code = int(code)
    community = val(raw, ["COMUNIDAD", "Comunidad"])
    return {
        "source": source, "sheet": str(sheet)[:150], "row": line,
        "code": str(code).strip() if code is not None else "",
        "projectName": val(raw, ["NOMBRE POA", "Nombre POA", "NOMBRE PROYECTO"]),
        "executor": val(raw, ["EJECUTOR", "Nombre Ejecutor"]),
        "license": val(raw, ["TIENE LICENCIA", "Tiene Licencia"]),
        "sector": val(raw, ["SECTOR", "Nombre Sector"]),
        "registeredOn": val(raw, ["FECHA REGISTRO", "Fecha Registro"]),
        "status": val(raw, ["ESTADO", "Nombre Estado", "Estado Gestion"]),
        "community": str(community).strip() if community is not None else "",
        "department": val(raw, ["DEPARTAMENTO", "Departamento"]),
        "municipality": val(raw, ["MUNICIPIO", "Municipio"]),
        "people": val(raw, ["PUEBLO INDÍGENA", "Pueblo indígena", "Pueblo Indigena"]),
        "stage": val(raw, ["ETAPA", "Etapa"]),
        "ethnicGroup": val(raw, ["GRUPO ÉTNICO", "Etnia", "Etnia "]),
        "isPomcas": truth(val(raw, ["Es POMCAS"])),
        "plannedOn": val(raw, ["Fecha Planeada"]),
        "actualOn": val(raw, ["Fecha Real"]),
        "managementStatus": val(raw, ["Estado Gestion"]),
        "certifiedPopulation": val(raw, ["Cantidad Pob Cert"]),
        "totalCommunities": val(raw, ["Total Comunidades"]),
        "adminActDate": val(raw, ["Fecha Acto Admin"]),
        "adminActNumber": val(raw, ["Num Acto Admin"]),
        "isCompleted": truth(val(raw, ["Es Etapa Finalizada"])),
        "isLast": truth(val(raw, ["Es Ultimo"])),
        "communityType": val(raw, ["Tipo Comunidad"]),
        "agreements": val(raw, ["Es Con Acuerdos"]),
        "pine": val(raw, ["Pine", "PINE"]),
        "docketNumber": val(raw, ["Num Radicado"]),
    }

def convert_date(x):
    return x.isoformat() if hasattr(x, "isoformat") else x

specs = [
    ("POAs.xlsx", "CURRENT", ["POAs"]),
    ("Análisis BD POAS DANCP.xlsx", "HISTORICAL", ["Diciembre 2020", "12 -2020", "SNICPL -2021", "SNICPLI 2021", "BD Febrero 2022", "Febrero 2022", "POAS eliminados"]),
]
for filename, scope, selected in specs:
    path = base / filename
    if not path.is_file():
        raise SystemExit(f"No se encuentra la fuente: {path}")
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    target = out / ("poas-current.jsonl" if scope == "CURRENT" else "poas-history.jsonl")
    count = 0
    with target.open("w", encoding="utf-8") as f:
        for sheet_name in selected:
            if sheet_name not in book.sheetnames:
                continue
            sheet = book[sheet_name]
            iterator = sheet.iter_rows(values_only=True)
            headers = next(iterator, None)
            if not headers:
                continue
            headers = [str(v).strip() if v is not None else "" for v in headers]
            if "POAS eliminados" in sheet_name:
                source = "SOURCE_DELETED"
            else:
                source = scope
            for line, values in enumerate(iterator, start=2):
                raw = dict(zip(headers, values))
                record = output_record(raw, source, sheet_name, line)
                if record["code"] and record["community"]:
                    record = {k: convert_date(v) for k, v in record.items()}
                    f.write(json.dumps(record, ensure_ascii=False, default=str) + "\n")
                    count += 1
    book.close()
    print(f"{filename}: {count} filas normalizadas; hojas {len(selected)}")
