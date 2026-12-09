-- Quotation designs were replaced with Tamil / Indian wedding themes.
-- Anything that used a retired design falls back to the default, Sage Arch.
UPDATE "Quotation" SET "theme" = 'sage'
WHERE "theme" NOT IN ('sage', 'thoranam', 'kuthuvilakku', 'pattu', 'thamarai', 'kolam', 'kids', 'studio');

UPDATE "Organization" SET "quoteTheme" = 'sage'
WHERE "quoteTheme" NOT IN ('sage', 'thoranam', 'kuthuvilakku', 'pattu', 'thamarai', 'kolam', 'kids', 'studio');
