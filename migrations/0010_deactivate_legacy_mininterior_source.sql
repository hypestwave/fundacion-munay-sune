UPDATE observatory_sources
SET active=0,last_sync_status='MANUAL',last_error=NULL
WHERE source_key='mininterior-consulta-previa';
