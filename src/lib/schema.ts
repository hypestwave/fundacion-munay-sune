import { mysqlTable, serial, int, varchar, text, longtext, boolean, decimal, date, timestamp, mysqlEnum, uniqueIndex, index } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(), email: varchar("email", { length: 190 }).notNull(),
  displayName: varchar("display_name", { length: 160 }).notNull(), passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["ADMIN", "EDITOR", "ANALYST", "READER"]).notNull().default("READER"),
  active: boolean("active").notNull().default(true), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [uniqueIndex("users_email_uq").on(t.email)]);
export const contactInquiries=mysqlTable("contact_inquiries",{
  id:serial("id").primaryKey(),name:varchar("name",{length:160}).notNull(),email:varchar("email",{length:190}).notNull(),organization:varchar("organization",{length:220}),inquiryType:mysqlEnum("inquiry_type",["API","COLLABORATION","GENERAL"]).notNull().default("GENERAL"),subject:varchar("subject",{length:220}).notNull(),message:text("message").notNull(),readAt:timestamp("read_at"),notifiedAt:timestamp("notified_at"),createdAt:timestamp("created_at").defaultNow().notNull(),
},t=>[index("contact_inquiries_unread_idx").on(t.readAt,t.createdAt),index("contact_inquiries_email_idx").on(t.email,t.createdAt)]);
export const sessions = mysqlTable("auth_sessions", {
  id: serial("id").primaryKey(), userId: int("user_id", { unsigned: true }).notNull(), tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);
export const poas = mysqlTable("poas", {
  id: serial("id").primaryKey(), code: varchar("code", { length: 64 }).notNull(), name: text("name").notNull(), executor: varchar("executor", { length: 500 }),
  license: varchar("license", { length: 40 }), isPomcas: boolean("is_pomcas"), dataScope: mysqlEnum("data_scope",["CURRENT","HISTORICAL","SOURCE_DELETED"]).notNull().default("CURRENT"), sector: varchar("sector", { length: 160 }), registeredOn: date("registered_on", { mode: "string" }), sourceUpdatedAt: timestamp("source_updated_at").defaultNow().notNull(),
}, t => [uniqueIndex("poas_code_uq").on(t.code), index("poas_sector_idx").on(t.sector)]);
export const communities = mysqlTable("communities", {
  id: serial("id").primaryKey(), signature: varchar("signature", { length: 64 }).notNull(), name: text("name").notNull(),
  people: varchar("people", { length: 220 }), ethnicGroup: varchar("ethnic_group", { length: 100 }), communityType: varchar("community_type", { length: 100 }), department: varchar("department", { length: 180 }), municipality: varchar("municipality", { length: 180 }), region: varchar("region", { length: 180 }), daneDepartment: varchar("dane_department", { length: 2 }), daneMunicipality: varchar("dane_municipality", { length: 5 }),
}, t => [uniqueIndex("communities_signature_uq").on(t.signature), index("communities_department_idx").on(t.department), index("communities_people_idx").on(t.people),index("communities_dane_municipality_idx").on(t.daneMunicipality)]);
export const communityMedia = mysqlTable("community_media", {
  id: serial("id").primaryKey(), communityId: int("community_id",{unsigned:true}).notNull(), description:text("description").notNull(), imageUrl:varchar("image_url",{length:1000}), imageCredit:varchar("image_credit",{length:220}), imageSourceUrl:varchar("image_source_url",{length:1000}), isPublished:boolean("is_published").notNull().default(false), createdAt:timestamp("created_at").defaultNow().notNull(), updatedAt:timestamp("updated_at").defaultNow().notNull(),
},t=>[uniqueIndex("community_media_community_uq").on(t.communityId)]);
export const poaCommunities = mysqlTable("poa_communities", {
  id: serial("id").primaryKey(), poaId: int("poa_id", { unsigned: true }).notNull(), communityId: int("community_id", { unsigned: true }).notNull(),
  status: varchar("status", { length: 120 }), stage: varchar("stage", { length: 180 }), managementStatus: varchar("management_status",{length:180}), certifiedPopulation:int("certified_population",{unsigned:true}), totalCommunities:int("total_communities",{unsigned:true}), pine:varchar("pine",{length:120}), agreements:varchar("has_agreements",{length:80}), docketNumber:varchar("docket_number",{length:180}), isCompleted:boolean("is_completed"),isLastStage:boolean("is_last_stage"),sourceRecordedAt:date("source_recorded_at",{mode:"string"}),
}, t => [uniqueIndex("poa_community_uq").on(t.poaId, t.communityId), index("poa_community_stage_idx").on(t.stage), index("poa_community_status_idx").on(t.status)]);
export const locations = mysqlTable("project_locations", {
  id: serial("id").primaryKey(), poaId: int("poa_id", { unsigned: true }).notNull(), communityId: int("community_id", { unsigned: true }),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(), longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  precision: mysqlEnum("precision", ["MUNICIPALITY", "COMMUNITY", "PROJECT", "SITE"]).notNull(), source: varchar("source", { length: 500 }).notNull(),
  publicLabel: varchar("public_label", { length: 220 }), isPublic: boolean("is_public").notNull().default(false), verifiedBy: int("verified_by", { unsigned: true }), verifiedAt: timestamp("verified_at"),
}, t => [index("locations_poa_idx").on(t.poaId), index("locations_public_idx").on(t.isPublic)]);
export const municipalityReferencePoints=mysqlTable("municipality_reference_points",{daneMunicipality:varchar("dane_municipality",{length:5}).primaryKey(),department:varchar("department",{length:180}).notNull(),municipality:varchar("municipality",{length:180}).notNull(),latitude:decimal("latitude",{precision:10,scale:7}).notNull(),longitude:decimal("longitude",{precision:10,scale:7}).notNull(),sourceUrl:varchar("source_url",{length:500}).notNull(),sourceUpdatedOn:date("source_updated_on",{mode:"string"}).notNull(),importedAt:timestamp("imported_at").defaultNow().notNull()},t=>[index("municipality_reference_name_idx").on(t.department,t.municipality)]);
export const norms = mysqlTable("norms", {
  id: serial("id").primaryKey(), title: varchar("title", { length: 500 }).notNull(), kind: varchar("kind", { length: 100 }).notNull(), jurisdiction: varchar("jurisdiction", { length: 160 }),
  category: varchar("category", { length: 220 }), authority: varchar("authority", { length: 220 }), issuedOn: date("issued_on", { mode: "string" }), summary: text("summary"), sourceUrl: varchar("source_url", { length: 1000 }).notNull(), localDocumentUrl:varchar("local_document_url",{length:500}), status: varchar("status", { length: 100 }),
}, t => [index("norms_category_idx").on(t.category), index("norms_issued_idx").on(t.issuedOn)]);
export const agendaItems = mysqlTable("legislative_agenda", {
  id: serial("id").primaryKey(), billCode: varchar("bill_code", { length: 180 }),externalId:varchar("external_id",{length:180}), agendaType:mysqlEnum("agenda_type",["LEGISLATIVE","JUDICIAL"]).notNull().default("LEGISLATIVE"),title: varchar("title", { length: 700 }).notNull(), chamber: varchar("chamber", { length: 100 }), author:varchar("author",{length:255}),rapporteur:varchar("rapporteur",{length:255}),filedOn:date("filed_on",{mode:"string"}),decisionDate:date("decision_date",{mode:"string"}),court:varchar("court",{length:255}),caseCode:varchar("case_code",{length:180}),magistrates:varchar("magistrates",{length:500}),defendant:varchar("defendant",{length:255}),ruling:text("ruling"),legislature: varchar("legislature", { length: 100 }), status: varchar("status", { length: 160 }), agendaDate:date("agenda_date",{mode:"string"}),agendaTime:varchar("agenda_time",{length:32}),category: varchar("category", { length: 220 }), summary: text("summary"), sourceUrl: varchar("source_url", { length: 1000 }),localDocumentUrl:varchar("local_document_url",{length:500}), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, t => [index("agenda_status_idx").on(t.status), index("agenda_legislature_idx").on(t.legislature)]);
export const publications = mysqlTable("publications", {
    id: serial("id").primaryKey(), kind: mysqlEnum("kind", ["BOLETIN", "REPORTE", "BIBLIOTECA"]).notNull(), title: varchar("title", { length: 700 }).notNull(), summary: text("summary"), publishedOn: date("published_on", { mode: "string" }), pueblo: varchar("pueblo", { length: 220 }), region: varchar("region", { length: 220 }), topic: varchar("topic", { length: 240 }), sourceUrl: varchar("source_url", { length: 1000 }).notNull(),localDocumentUrl:varchar("local_document_url",{length:500}), status: mysqlEnum("status", ["DRAFT", "PUBLISHED"]).notNull().default("DRAFT"), createdBy: int("created_by", { unsigned: true }), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [index("publications_kind_status_idx").on(t.kind, t.status), index("publications_published_idx").on(t.publishedOn)]);
export const importRuns = mysqlTable("import_runs", {
  id: serial("id").primaryKey(), filename: varchar("filename", { length: 255 }).notNull(), sha256: varchar("sha256", { length: 64 }).notNull(), sourceLabel:varchar("source_label",{length:160}).notNull(),status: mysqlEnum("status", ["STAGING","VALIDATED","COMMITTED","FAILED"]).notNull(), rowsRead: int("rows_read").notNull().default(0), poasCreated:int("poas_created").notNull().default(0),poasUpdated:int("poas_updated").notNull().default(0),communitiesCreated:int("communities_created").notNull().default(0),linksCreated:int("links_created").notNull().default(0),eventsAdded:int("events_added").notNull().default(0),reportJson:text("report_json"),message: text("message"), startedAt: timestamp("started_at").defaultNow().notNull(), finishedAt: timestamp("finished_at"), userId: int("user_id", { unsigned: true }),
}, t => [index("imports_date_idx").on(t.startedAt)]);
export const etlStageRows=mysqlTable("etl_stage_rows",{id:serial("id").primaryKey(),runId:int("run_id",{unsigned:true}).notNull(),rowNo:int("row_no",{unsigned:true}).notNull(),sourceKey:varchar("source_key",{length:64}).notNull(),communitySignature:varchar("community_signature",{length:64}).notNull(),payload:text("payload").notNull()},t=>[uniqueIndex("etl_stage_row_uq").on(t.runId,t.rowNo),index("etl_stage_pair_idx").on(t.runId,t.sourceKey,t.communitySignature)]);
export const auditLogs = mysqlTable("audit_logs", {
  id: serial("id").primaryKey(), userId: int("user_id", { unsigned: true }), action: varchar("action", { length: 160 }).notNull(), entity: varchar("entity", { length: 160 }), entityId: varchar("entity_id", { length: 160 }), details: text("details"), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [index("audit_date_idx").on(t.createdAt), index("audit_user_idx").on(t.userId)]);

export const poaStageEvents = mysqlTable("poa_stage_events", {
 id: serial("id").primaryKey(), eventKey: varchar("event_key", {length:64}).notNull(), poaId:int("poa_id",{unsigned:true}).notNull(), communityId:int("community_id",{unsigned:true}).notNull(), stage:varchar("stage",{length:180}), managementStatus:varchar("management_status",{length:180}), plannedOn:date("planned_on",{mode:"string"}), actualOn:date("actual_on",{mode:"string"}), adminActDate:date("admin_act_date",{mode:"string"}), adminActNumber:varchar("admin_act_number",{length:180}), managementId:varchar("management_id",{length:100}), isCompleted:boolean("is_completed"), isLastStage:boolean("is_last_stage"), docketNumber:varchar("docket_number",{length:180}), agreements:varchar("agreements",{length:80}), sourceLabel:varchar("source_label",{length:160}).notNull(), sourceSheet:varchar("source_sheet",{length:160}), sourceRow:int("source_row",{unsigned:true}), importRunId:int("import_run_id",{unsigned:true}), recordedAt:timestamp("recorded_at").defaultNow().notNull()
},t=>[uniqueIndex("stage_events_key_uq").on(t.eventKey),index("stage_event_poa_idx").on(t.poaId),index("stage_event_community_idx").on(t.communityId),index("stage_event_actual_idx").on(t.actualOn)]);

export const observatorySources = mysqlTable("observatory_sources", {
  id: serial("id").primaryKey(), sourceKey: varchar("source_key", { length: 80 }).notNull(), title: varchar("title", { length: 500 }).notNull(),
  publisher: varchar("publisher", { length: 240 }).notNull(), category: varchar("category", { length: 120 }).notNull(),
  connector: mysqlEnum("connector", ["SOCRATA", "DOCUMENTAL"]).notNull().default("SOCRATA"), datasetId: varchar("dataset_id", { length: 9 }),
  sourceUrl: varchar("source_url", { length: 1000 }).notNull(), apiUrl: varchar("api_url", { length: 1000 }), updateFrequency: varchar("update_frequency", { length: 80 }).notNull().default("Mensual · revisar metadatos"),
  licenseLabel: varchar("license_label", { length: 180 }), active: boolean("active").notNull().default(true), lastSyncAt: timestamp("last_sync_at"),
  lastSyncStatus: mysqlEnum("last_sync_status", ["PENDING", "SUCCEEDED", "PARTIAL", "FAILED", "MANUAL"]).notNull().default("PENDING"),
  lastSyncCount: int("last_sync_count", { unsigned: true }).notNull().default(0), backfillOffset: int("backfill_offset", { unsigned: true }).notNull().default(0), backfillComplete: boolean("backfill_complete").notNull().default(false), lastError: text("last_error"), createdBy: int("created_by", { unsigned: true }),
  createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, t => [uniqueIndex("observatory_source_key_uq").on(t.sourceKey), uniqueIndex("observatory_source_dataset_uq").on(t.datasetId), index("observatory_source_category_idx").on(t.category)]);
export const sourceSyncRuns = mysqlTable("source_sync_runs", {
  id: serial("id").primaryKey(), sourceId: int("source_id", { unsigned: true }).notNull(), userId: int("user_id", { unsigned: true }),
  status: mysqlEnum("status", ["RUNNING", "SUCCEEDED", "PARTIAL", "FAILED"]).notNull(), recordsReceived: int("records_received", { unsigned: true }).notNull().default(0),
  recordsInserted: int("records_inserted", { unsigned: true }).notNull().default(0), recordsUpdated: int("records_updated", { unsigned: true }).notNull().default(0),
  startedAt: timestamp("started_at").defaultNow().notNull(), finishedAt: timestamp("finished_at"), errorMessage: text("error_message"), details: text("details"),
}, t => [index("source_sync_history_idx").on(t.sourceId, t.startedAt)]);
export const sourceRecords = mysqlTable("source_records", {
  id: serial("id").primaryKey(), sourceId: int("source_id", { unsigned: true }).notNull(), externalKey: varchar("external_key", { length: 190 }).notNull(),
  payload: longtext("payload").notNull(), payloadHash: varchar("payload_hash", { length: 64 }).notNull(), sourceUpdatedAt: varchar("source_updated_at", { length: 80 }),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(), syncRunId: int("sync_run_id", { unsigned: true }).notNull(),
}, t => [uniqueIndex("source_record_external_uq").on(t.sourceId, t.externalKey), index("source_record_fetched_idx").on(t.sourceId, t.fetchedAt)]);
export const poaInteractionLogs = mysqlTable("poa_interaction_logs", {
  id: serial("id").primaryKey(), poaId: int("poa_id", { unsigned: true }).notNull(), communityId: int("community_id", { unsigned: true }),
  interactionKind: mysqlEnum("interaction_kind", ["REUNION", "INTERCAMBIO", "VISITA", "SEGUIMIENTO", "ACUERDO", "OTRO"]).notNull().default("INTERCAMBIO"),
  occurredOn: date("occurred_on", { mode: "string" }).notNull(), title: varchar("title", { length: 220 }).notNull(), summary: text("summary").notNull(),
  sourceUrl: varchar("source_url", { length: 1000 }), visibility: mysqlEnum("visibility", ["INTERNAL", "PUBLIC"]).notNull().default("INTERNAL"),
  createdBy: int("created_by", { unsigned: true }), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [index("poa_log_timeline_idx").on(t.poaId, t.occurredOn)]);
export const poaGeometries = mysqlTable("poa_geometries", {
  id: serial("id").primaryKey(), poaId: int("poa_id", { unsigned: true }).notNull(), communityId: int("community_id", { unsigned: true }),
  label: varchar("label", { length: 240 }).notNull(), geometryType: mysqlEnum("geometry_type", ["Polygon", "MultiPolygon"]).notNull(), geojsonPayload: longtext("geojson_payload").notNull(),
  sourceUrl: varchar("source_url", { length: 1000 }), precisionNote: varchar("precision_note", { length: 220 }).notNull(), visibility: mysqlEnum("visibility", ["INTERNAL", "PUBLIC"]).notNull().default("INTERNAL"),
  createdBy: int("created_by", { unsigned: true }), createdAt: timestamp("created_at").defaultNow().notNull(),
}, t => [index("poa_geometry_timeline_idx").on(t.poaId, t.createdAt)]);
