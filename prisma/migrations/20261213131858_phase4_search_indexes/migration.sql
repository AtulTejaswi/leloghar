-- CreateIndex
CREATE INDEX "Listing_status_transactionType_cityId_publishedAt_idx" ON "Listing"("status", "transactionType", "cityId", "publishedAt");

-- CreateIndex
CREATE INDEX "Listing_status_transactionType_cityId_localityId_publishedA_idx" ON "Listing"("status", "transactionType", "cityId", "localityId", "publishedAt");

-- CreateIndex
CREATE INDEX "Listing_status_transactionType_cityId_price_idx" ON "Listing"("status", "transactionType", "cityId", "price");

-- CreateIndex
CREATE INDEX "Listing_status_transactionType_areaUnit_areaValue_idx" ON "Listing"("status", "transactionType", "areaUnit", "areaValue");
