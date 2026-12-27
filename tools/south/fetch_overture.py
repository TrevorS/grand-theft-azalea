"""Building outlines and place names from Overture Maps."""

from frame import *
import duckdb, pickle, time

c = duckdb.connect('ov.db')
for x in ["INSTALL httpfs", "LOAD httpfs", "INSTALL spatial", "LOAD spatial", "SET s3_region='us-west-2'"]:
    c.execute(x)
R = "s3://overturemaps-us-west-2/release/2026-12-16.0"
bb = f"bbox.xmin>{LL[0]} and bbox.xmax<{LL[2]} and bbox.ymin>{LL[1]} and bbox.ymax<{LL[3]}"
for n, p, cols in [
    ('b', 'theme=buildings/type=building', 'id,height,num_floors,class,subtype,names.primary as nm,ST_AsWKB(geometry) g'),
    (
        'pl',
        'theme=places/type=place',
        'names.primary as nm,basic_category as cat,taxonomy.primary as tax,brand.names.primary as brand,brand.wikidata as bw,confidence,operating_status as os,ST_AsWKB(geometry) g',
    ),
]:
    t = time.time()
    try:
        c.execute(f"create or replace table {n} as select {cols} from read_parquet('{R}/{p}/*',hive_partitioning=1) where {bb}")
        print(n, c.execute(f"select count(*) from {n}").fetchall(), time.time() - t, flush=True)
    except Exception as e:
        print(n, str(e)[:600], flush=True)
c.close()
