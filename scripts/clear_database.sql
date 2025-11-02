-- Clear all embeddings and resources from the database
-- Run this before uploading new documents

BEGIN;

DELETE FROM embeddings;
DELETE FROM resources;

SELECT COUNT(*) as remaining_embeddings FROM embeddings;
SELECT COUNT(*) as remaining_resources FROM resources;

COMMIT;
