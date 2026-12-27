// Places to read about south of Forsyth. [u, v, reach, title, text, sources, group]; facts from the pages named on each card.
export function southPlaces(POI) {
  const G = 'Southside and Sandfly',
    L = (u, v, r, t, x, s) => POI.push([u, v, r, t, x, s, G]);
  L(
    1680,
    -2300,
    18,
    'Victory Drive',
    'The street took this name in 1923 to remember the First World War. By 1929 about 400 palmettos lined it, and that April a granite monument went up here at Waters Avenue with the names of the county’s dead.',
    'City of Savannah Municipal Archives; SAH Archipedia; Baldwin Park Neighborhood Association',
  );
  L(
    2215,
    -2330,
    26,
    'Grayson Stadium',
    'The ballpark opened in 1926. A hurricane wrecked it in 1940 and it was rebuilt the next year. Hank Aaron played here at 19. The Savannah Bananas have filled it since 2016.',
    'WSAV; Savannah Bananas; Sports Illustrated; Wikipedia',
  );
  L(
    1990,
    -2300,
    24,
    'Daffin Park',
    'John Nolen drew the plan in 1907 for a fee of $500. It was the city’s first big park of the new century, a little over 80 acres, and took decades to finish.',
    'City of Savannah Municipal Archives',
  );
  L(
    1010,
    -2500,
    30,
    'Ardsley Park and Chatham Crescent',
    'Two developers laid out these neighborhoods side by side in 1910, among the city’s first built with cars in mind. Chatham Crescent turned Oglethorpe’s squares into circles, which are easier to drive around.',
    'SAH Archipedia; National Register of Historic Places',
  );
  L(
    4560,
    -4180,
    30,
    'Savannah State University',
    'Georgia’s oldest public historically Black university. It began in Athens in 1890 and moved here on October 7, 1891, with five teachers and eight students under its first president, Richard R. Wright.',
    'New Georgia Encyclopedia; Savannah State University',
  );
  L(
    150,
    -7560,
    60,
    'Oglethorpe Mall',
    'A single-story mall from 1969, still trading. The parking lot is the best place on the Southside to practise a handbrake turn.',
    'DeadMalls.com for the date; OpenStreetMap and laser survey for the shape',
  );
  L(
    4232,
    -7690,
    40,
    'Truman Parkway',
    'First planned as the Casey Canal Parkway and renamed after President Truman died in 1972. The last stretch, over the Vernon River marsh to Abercorn Street, opened on March 14, 2014. The bridges here follow the laser survey.',
    'AARoads; Construction Equipment Guide; Wikipedia; USGS laser survey',
  );
  L(
    4341,
    -8126,
    26,
    'Sandfly',
    'Families freed from the nearby Wormsloe and Modena plantations founded Sandfly after the Civil War, and their descendants still live here. Around 1900 its streetcar junction tied Isle of Hope, Thunderbolt and the river settlements to downtown.',
    'Georgia Historical Society; SAH Archipedia',
  );
  L(
    5262,
    -8950,
    26,
    'Wormsloe',
    'The avenue beyond the gate runs a mile and a half between more than 400 live oaks, set out in the early 1890s to mark the birth of a son. At the far end are the tabby walls of Noble Jones’s house from about 1740.',
    'Georgia State Parks; SAH Archipedia; The Cultural Landscape Foundation',
  );
  L(
    6480,
    -8330,
    34,
    'Isle of Hope',
    'Noble Jones, John Fallowfield and Henry Parker settled this bend in the river in 1736. It is now a National Register district along the bluff.',
    'Isle of Hope Historical Association marker',
  );
  L(
    -2985,
    -11700,
    40,
    'Armstrong Campus',
    'Armstrong began in 1935 in the Armstrong mansion on Forsyth Park, which you can visit on the old map. The college moved to these 250 acres in January 1966 and joined Georgia Southern University in 2018.',
    'New Georgia Encyclopedia; Georgia Southern University',
  );
  L(
    -4201,
    -11190,
    60,
    'Savannah Mall',
    'It opened on August 29, 1990, and was meant to beat Oglethorpe Mall. The halls closed in early 2023. Planners have since drawn a new town center here, with streets and a square in the Savannah pattern.',
    'Wikipedia; Congress for the New Urbanism',
  );
}
