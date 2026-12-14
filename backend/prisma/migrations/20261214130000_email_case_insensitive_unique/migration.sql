DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "users"
        GROUP BY lower("email")
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce case-insensitive email uniqueness: duplicate normalized values exist.';
    END IF;
END
$$;

CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"));
