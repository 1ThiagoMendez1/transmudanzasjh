CREATE TABLE system_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text NOT NULL UNIQUE,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('administrador','conductor','contador','ayudante')),
 status text NOT NULL DEFAULT 'Activo' CHECK(status IN ('Activo','Inactivo')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX driver_account_name ON system_users(lower(name)) WHERE role='conductor';
CREATE TABLE quotes (
 id text PRIMARY KEY, data jsonb NOT NULL, status text NOT NULL DEFAULT 'Recibida',
 locked boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE quote_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id text NOT NULL REFERENCES quotes, sender text NOT NULL,
 text text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quote_chat ON quote_messages(quote_id,created_at);
CREATE TABLE journeys (
 id text PRIMARY KEY, driver_id uuid REFERENCES system_users ON DELETE SET NULL, driver text NOT NULL, truck text NOT NULL,
 origin text NOT NULL, destination text NOT NULL, fund bigint NOT NULL, spent bigint NOT NULL DEFAULT 0,
 helpers text[] NOT NULL DEFAULT '{}',quote_id text REFERENCES quotes, status text NOT NULL DEFAULT 'Iniciando',
 progress integer NOT NULL DEFAULT 5, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE journey_nodes (
 seq bigint GENERATED ALWAYS AS IDENTITY, id text NOT NULL, journey_id text REFERENCES journeys ON DELETE CASCADE,
 data jsonb NOT NULL, PRIMARY KEY(journey_id,id)
);
CREATE TABLE expenses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),journey_id text REFERENCES journeys ON DELETE RESTRICT,
 amount bigint NOT NULL CHECK(amount>0), description text NOT NULL,category text NOT NULL,
 expense_date timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE attachments (
 id uuid PRIMARY KEY,quote_id text REFERENCES quotes, journey_id text REFERENCES journeys ON DELETE RESTRICT,
 name text NOT NULL, mime text NOT NULL, kind text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(quote_id,journey_id)=1)
);
CREATE TABLE catalog_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), collection text NOT NULL, data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_collection ON catalog_records(collection,created_at);
CREATE TABLE dispatch_chat (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,author uuid REFERENCES system_users ON DELETE SET NULL,
 sender text NOT NULL,text text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
