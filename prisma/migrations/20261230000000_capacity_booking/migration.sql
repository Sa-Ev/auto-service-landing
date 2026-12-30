-- Additive for the deployed code: new tables, nullable columns, dropped unique index.
CREATE TABLE "WorkplaceType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "WorkplaceType_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Workplace" (
    "id" TEXT NOT NULL,
    "typeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Workplace_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Service" (
    "id" TEXT NOT NULL,
    "typeId" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "name" JSONB NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OpeningHours" (
    "weekday" INTEGER NOT NULL,
    "open" INTEGER NOT NULL,
    "close" INTEGER NOT NULL,
    CONSTRAINT "OpeningHours_pkey" PRIMARY KEY ("weekday")
);

ALTER TABLE "Booking"
    ADD COLUMN "endsAt" TIMESTAMP(3),
    ADD COLUMN "serviceId" TEXT,
    ADD COLUMN "workplaceId" TEXT,
    ADD COLUMN "note" TEXT;

DROP INDEX "Booking_date_key";
CREATE INDEX "Booking_date_idx" ON "Booking"("date");

ALTER TABLE "Workplace" ADD CONSTRAINT "Workplace_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "WorkplaceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Service" ADD CONSTRAINT "Service_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "WorkplaceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_workplaceId_fkey" FOREIGN KEY ("workplaceId") REFERENCES "Workplace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Start configuration
INSERT INTO "WorkplaceType" ("id", "name") VALUES
    ('lift', 'Hebebühne'),
    ('tyres', 'Reifen'),
    ('alignment', 'Achsvermessung'),
    ('ac', 'Klima/Diagnose');

INSERT INTO "Workplace" ("id", "typeId", "name") VALUES
    ('lift-1', 'lift', 'Hebebühne 1'),
    ('lift-2', 'lift', 'Hebebühne 2'),
    ('tyres-1', 'tyres', 'Reifenmontage'),
    ('alignment-1', 'alignment', 'Achsmessstand'),
    ('ac-1', 'ac', 'Klimagerät');

INSERT INTO "Service" ("id", "typeId", "durationMin", "sortOrder", "name") VALUES
    ('tyres', 'tyres', 60, 1, '{"de":"Reifenservice","ru":"Шиномонтаж","en":"Tyre service"}'),
    ('alignment', 'alignment', 60, 2, '{"de":"Achsvermessung","ru":"Развал-схождение","en":"Wheel alignment"}'),
    ('ac', 'ac', 60, 3, '{"de":"Klimaservice","ru":"Обслуживание кондиционера","en":"Air conditioning service"}'),
    ('inspection', 'lift', 120, 4, '{"de":"Inspektion","ru":"Инспекция (ТО)","en":"Inspection"}'),
    ('hu-au', 'lift', 120, 5, '{"de":"HU/AU","ru":"Техосмотр HU/AU","en":"HU/AU (MOT)"}'),
    ('repair', 'lift', 120, 6, '{"de":"Reparatur / etwas stimmt nicht","ru":"Ремонт / что-то не так","en":"Repair / something is wrong"}');

INSERT INTO "OpeningHours" ("weekday", "open", "close") VALUES
    (1, 480, 1020), (2, 480, 1020), (3, 480, 1020), (4, 480, 1020), (5, 480, 1020),
    (6, 540, 780);
