ALTER TABLE players ADD COLUMN coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0);
ALTER TABLE players ADD COLUMN equipped TEXT NOT NULL DEFAULT '{"board":"wood","piece":"bottlecap","colour":"green","effect":null}';
CREATE TABLE owned (player_id INTEGER NOT NULL, item TEXT NOT NULL, PRIMARY KEY (player_id, item));
CREATE TABLE daily (player_id INTEGER NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, PRIMARY KEY (player_id, day, kind));
