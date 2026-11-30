-- SQLCMD mode, run from the repository root:
-- sqlcmd -S localhost -E -C -I -b -i database/deploy_all.sql
:on error exit
:r database/00_create_database.sql
:r database/01_tables.sql
:r database/02_indexes.sql
:r database/03_views.sql
:r database/04_scalar_functions.sql
:r database/05_table_functions.sql
:r database/06_procedures.sql
:r database/07_triggers.sql
:r database/08_seed.sql
