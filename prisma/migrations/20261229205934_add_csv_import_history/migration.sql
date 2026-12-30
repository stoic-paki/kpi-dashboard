-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rowCount" INTEGER NOT NULL,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRow" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sales" DECIMAL(10,2) NOT NULL,
    "salesTarget" DECIMAL(10,2) NOT NULL,
    "activations" INTEGER NOT NULL,
    "upgrades" INTEGER NOT NULL,
    "accessoryRevenue" DECIMAL(10,2) NOT NULL,
    "laborHours" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "ImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyStatBaseline" (
    "storeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sales" DECIMAL(10,2) NOT NULL,
    "salesTarget" DECIMAL(10,2) NOT NULL,
    "activations" INTEGER NOT NULL,
    "upgrades" INTEGER NOT NULL,
    "accessoryRevenue" DECIMAL(10,2) NOT NULL,
    "laborHours" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "DailyStatBaseline_pkey" PRIMARY KEY ("storeId","date")
);

-- CreateIndex
CREATE INDEX "ImportBatch_organizationId_importedAt_idx" ON "ImportBatch"("organizationId", "importedAt");

-- CreateIndex
CREATE INDEX "ImportRow_storeId_date_idx" ON "ImportRow"("storeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ImportRow_batchId_storeId_date_key" ON "ImportRow"("batchId", "storeId", "date");

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyStatBaseline" ADD CONSTRAINT "DailyStatBaseline_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
