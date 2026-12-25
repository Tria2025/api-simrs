-- Correct any rows returned by this query before applying the NOT NULL constraints.
SELECT id, nama
FROM dokter
WHERE spesialisasi IS NULL
   OR TRIM(spesialisasi) = ''
   OR no_sip IS NULL
   OR TRIM(no_sip) = '';

ALTER TABLE dokter
    MODIFY COLUMN spesialisasi VARCHAR(100)
        CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
    MODIFY COLUMN no_sip VARCHAR(50)
        CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL;
