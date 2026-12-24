"""Where each mountain lies. box: west edge, north edge, width and height in metres of its own UTM zone; cell: metres between two heights of the
game's grid; res: metres between two heights while the files are made. line: heights between which the trees grow shorter and end; low: a height below the
whole box; sat: day of the satellite picture; woods: which trees grow there, see kinds() in ground.py. Everything else about a mountain is in mountains/<key>/mountain.js."""
HILL = {
    'snowbird': dict(epsg=26912, box=(442300, 4493100, 5100, 4200), cell=3, res=1, sat='20230216', line=(2950, 3280), low=2250, woods='rockies', aspen=2720, find=(-111.71, 40.535, -111.60, 40.605)),
    'brighton': dict(epsg=26912, box=(448700, 4495400, 4500, 3600), cell=3, res=1, sat='20230216', line=(3000, 3300), low=2550, woods='rockies', aspen=2820, groomed=('Terrain Park', 'My oh My', 'Candyland', 'Pee Wee'), find=(-111.63, 40.565, -111.54, 40.63)),
    'deervalley': dict(epsg=26912, box=(454800, 4499700, 8400, 6300), cell=3, res=1, sat='20230216', line=(2950, 3300), low=1840, woods='rockies', aspen=2650, lakes=True, find=(-111.55, 40.575, -111.39, 40.665)),
    'jacksonhole': dict(epsg=26912, box=(509700, 4829100, 4800, 4800), cell=3, res=1, sat='20210303', line=(2850, 3180), low=1850, woods='rockies', aspen=2350, pines=(2250, 2600), find=(-110.91, 43.555, -110.80, 43.635)),
    'heavenly': dict(epsg=26911, box=(244300, 4317300, 6600, 6900), cell=3, res=1, sat='20230302', line=(2850, 3200), low=1880, woods='sierra', pines=(2050, 2650), lakes=True, tall=.65, find=(-119.99, 38.875, -119.86, 38.99)),
    'palisades': dict(epsg=26910, box=(733900, 4343700, 6900, 8100), cell=3, res=1, sat='20230302', line=(2480, 2800), low=1860, woods='sierra', pines=(1950, 2400), lakes=True, tall=.65, find=(-120.31, 39.135, -120.19, 39.235)),
    'bigsky': dict(epsg=26912, box=(463500, 5018400, 8400, 7200), cell=3, res=1, sat='20230209', line=(2720, 3020), low=2020, woods='rockies', aspen=0, pines=(2250, 2650), find=(-111.50, 45.215, -111.32, 45.345)),
    'stratton': dict(epsg=26918, box=(668300, 4776300, 3900, 3600), cell=3, res=1, sat='20220206', line=(1120, 1400), low=470, woods='east', pines=(550, 850), find=(-72.95, 43.07, -72.86, 43.145)),
    'whistler': dict(epsg=32610, box=(500000, 5552400, 9600, 9400), cell=4, res=2, sat='20220306', line=(1560, 1880), low=600, woods='coast', pines=(700, 1150), tall=.65, find=(-123.03, 50.02, -122.84, 50.145)),
    'lakelouise': dict(epsg=32611, box=(557600, 5702900, 5400, 4800), cell=3, res=1, sat='20230330', line=(2080, 2340), low=1550, woods='rockies', aspen=0, pines=(1650, 1950), find=(-116.21, 51.405, -116.04, 51.495)),
    'portillo': dict(epsg=32719, box=(391900, 6368600, 4500, 4500), cell=3, res=1, sat='20250825', line=(2400, 2450), low=2420, woods='alps', pines=(0, 1), lakes=True, find=(-70.18, -32.87, -70.07, -32.79)),
    'zermatt': dict(epsg=32632, box=(398300, 5099300, 10600, 13400), cell=5, res=2.5, sat='20210225', line=(2080, 2380), low=1500, woods='alps', pines=(1900, 2250), larch=.35, step=.05, signs='europe', find=(7.61, 45.88, 7.86, 46.07)),
    'sellaronda': dict(epsg=32632, box=(709600, 5160500, 12300, 10600), cell=5, res=2.5, sat='20210217', line=(1980, 2230), low=1360, woods='alps', pines=(1850, 2150), larch=.2, signs='europe', find=(11.68, 46.43, 11.97, 46.62)),
    'verbier': dict(epsg=32632, box=(361200, 5116200, 11200, 12800), cell=5, res=2.5, sat='20210223', line=(1980, 2230), low=440, woods='alps', pines=(1850, 2150), larch=.25, step=.05, signs='europe', find=(7.15, 46.00, 7.47, 46.21)),
}
WORK = '/root/m/w'  # where the downloads and the steps in between are kept
