import type { OsmGeoJson, OsmLandmarkSpec, OsmPropAnchor } from '../osmLoader';

/**
 * Historic Peninsula / Old 2000s Istanbul (Suriçi) baked WGS84 GeoJSON dataset.
 *
 * SOURCE TRANSPARENCY NOTE:
 * Live OpenStreetMap Overpass API queries were attempted once during build time:
 * - overpass-api.de/api/interpreter -> connection refused (network policy, exit 7)
 * - overpass.kumi.systems/api/interpreter -> HTTP 504 gateway timeout
 *
 * Because live Overpass downloads are unreachable from this sandbox, this module is a
 * **curated geographic reconstruction** using true WGS84 lat/lon coordinates centered on
 * Kapalıçarşı / Çemberlitaş / Nuruosmaniye / Beyazıt / Divanyolu (41.0106°N, 28.9680°E).
 * Zero external runtime network requests are made.
 */
export const ISTANBUL_2000S_SOURCE: 'osm-overpass' | 'curated-historic' = 'curated-historic';

export const ISTANBUL_2000S_ATTRIBUTION =
  'Curated geographic reconstruction of Historic Istanbul / Suriçi (41.0106°N, 28.9680°E) — live OSM Overpass unreachable in build sandbox';

export const ISTANBUL_2000S_ORIGIN = {
  "lat": 41.0106,
  "lon": 28.968
};

/** 1 game meter ≈ 4.55 real meters (fits historic core cleanly inside the 220m × 220m playable map). */
export const ISTANBUL_2000S_SCALE = 0.22;

export const ISTANBUL_2000S_GEOJSON: OsmGeoJson = {
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "id": "cc_cevahir",
        "name": "Cevahir Bedesteni (İç Bedesten)",
        "building": "yes",
        "style": "bedesten",
        "height": 9.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969411,
              41.011033
            ],
            [
              28.97003,
              41.011082
            ],
            [
              28.970106,
              41.010534
            ],
            [
              28.969487,
              41.010485
            ],
            [
              28.969411,
              41.011033
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "cc_sandal",
        "name": "Sandal Bedesteni",
        "building": "yes",
        "style": "bedesten",
        "height": 8.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970208,
              41.011291
            ],
            [
              28.970773,
              41.011336
            ],
            [
              28.970824,
              41.01097
            ],
            [
              28.970259,
              41.010926
            ],
            [
              28.970208,
              41.011291
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "cc_cuhacilar",
        "name": "Çuhacılar Hanı",
        "building": "yes",
        "style": "han",
        "height": 8.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965933,
              41.011256
            ],
            [
              28.966552,
              41.011207
            ],
            [
              28.966518,
              41.010964
            ],
            [
              28.966276,
              41.010983
            ],
            [
              28.966253,
              41.01082
            ],
            [
              28.965877,
              41.01085
            ],
            [
              28.965933,
              41.011256
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "cc_sahaflar",
        "name": "Sahaflar Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.2,
        "levels": 1,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965839,
              41.010565
            ],
            [
              28.96646,
              41.010532
            ],
            [
              28.966427,
              41.010186
            ],
            [
              28.965807,
              41.010219
            ],
            [
              28.965839,
              41.010565
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "gate_nuruosmaniye",
        "name": "Kapalıçarşı Nuruosmaniye Kapısı",
        "building": "yes",
        "style": "gate",
        "height": 8.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969315,
              41.010147
            ],
            [
              28.969653,
              41.010201
            ],
            [
              28.969694,
              41.010057
            ],
            [
              28.969355,
              41.010003
            ],
            [
              28.969315,
              41.010147
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "gate_beyazit",
        "name": "Kapalıçarşı Beyazıt Kapısı",
        "building": "yes",
        "style": "gate",
        "height": 8.2,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966375,
              41.010021
            ],
            [
              28.966716,
              41.009976
            ],
            [
              28.966682,
              41.009831
            ],
            [
              28.966341,
              41.009877
            ],
            [
              28.966375,
              41.010021
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "gate_mahmutpasa",
        "name": "Mahmutpaşa Kapısı",
        "building": "yes",
        "style": "gate",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968768,
              41.011654
            ],
            [
              28.9691,
              41.011689
            ],
            [
              28.969126,
              41.011547
            ],
            [
              28.968794,
              41.011512
            ],
            [
              28.968768,
              41.011654
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "gate_fesciler",
        "name": "Fesçiler Kapısı",
        "building": "yes",
        "style": "gate",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966873,
              41.011689
            ],
            [
              28.967205,
              41.011654
            ],
            [
              28.967179,
              41.011512
            ],
            [
              28.966847,
              41.011547
            ],
            [
              28.966873,
              41.011689
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_kalpakcilar_e",
        "name": "Kalpakçılarbaşı Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969641,
              41.009959
            ],
            [
              28.970235,
              41.009991
            ],
            [
              28.970255,
              41.009771
            ],
            [
              28.969661,
              41.009739
            ],
            [
              28.969641,
              41.009959
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_kalpakcilar_w",
        "name": "Halıcılar Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965778,
              41.009823
            ],
            [
              28.966345,
              41.009793
            ],
            [
              28.966326,
              41.009581
            ],
            [
              28.965759,
              41.009611
            ],
            [
              28.965778,
              41.009823
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_kuyumcular",
        "name": "Kuyumcular Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969384,
              41.011474
            ],
            [
              28.969984,
              41.011537
            ],
            [
              28.970025,
              41.011319
            ],
            [
              28.969425,
              41.011255
            ],
            [
              28.969384,
              41.011474
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_yaglikcilar",
        "name": "Yağlıkçılar Sokağı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.5,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.967028,
              41.012171
            ],
            [
              28.967539,
              41.012131
            ],
            [
              28.967511,
              41.011928
            ],
            [
              28.967,
              41.011968
            ],
            [
              28.967028,
              41.012171
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_terlikciler",
        "name": "Terlikçiler Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.5,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968488,
              41.012131
            ],
            [
              28.968999,
              41.012171
            ],
            [
              28.969027,
              41.011968
            ],
            [
              28.968516,
              41.011928
            ],
            [
              28.968488,
              41.012131
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_takke_n",
        "name": "Takkeciler Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966214,
              41.011747
            ],
            [
              28.966685,
              41.011697
            ],
            [
              28.966648,
              41.011495
            ],
            [
              28.966176,
              41.011545
            ],
            [
              28.966214,
              41.011747
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_sipahi",
        "name": "Sipahi Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969688,
              41.010414
            ],
            [
              28.97013,
              41.010443
            ],
            [
              28.970154,
              41.010231
            ],
            [
              28.969712,
              41.010202
            ],
            [
              28.969688,
              41.010414
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bz_ic_cebeci",
        "name": "Bakırcılar Sokağı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.4,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965656,
              41.010117
            ],
            [
              28.966088,
              41.010094
            ],
            [
              28.966069,
              41.009899
            ],
            [
              28.965638,
              41.009922
            ],
            [
              28.965656,
              41.010117
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "mosque_nuruosmaniye",
        "name": "Nuruosmaniye Camii",
        "building": "yes",
        "amenity": "place_of_worship",
        "style": "mosque",
        "height": 18.8,
        "levels": 4,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970613,
              41.010638
            ],
            [
              28.97142,
              41.010702
            ],
            [
              28.971502,
              41.010113
            ],
            [
              28.970695,
              41.010049
            ],
            [
              28.970613,
              41.010638
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "mosque_beyazit",
        "name": "Beyazıt Camii",
        "building": "yes",
        "amenity": "place_of_worship",
        "style": "mosque",
        "height": 17.8,
        "levels": 4,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964606,
              41.010529
            ],
            [
              28.965442,
              41.010485
            ],
            [
              28.965388,
              41.009895
            ],
            [
              28.964551,
              41.009939
            ],
            [
              28.964606,
              41.010529
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "mosque_mahmutpasa",
        "name": "Mahmutpaşa Camii",
        "building": "yes",
        "amenity": "place_of_worship",
        "style": "mosque",
        "height": 14.8,
        "levels": 3,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970138,
              41.012317
            ],
            [
              28.970788,
              41.012404
            ],
            [
              28.970895,
              41.011945
            ],
            [
              28.970245,
              41.011859
            ],
            [
              28.970138,
              41.012317
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "mosque_atik_ali",
        "name": "Gazi Atik Ali Paşa Camii",
        "building": "yes",
        "amenity": "place_of_worship",
        "style": "mosque",
        "height": 13.4,
        "levels": 3,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968588,
              41.008888
            ],
            [
              28.969162,
              41.008873
            ],
            [
              28.969143,
              41.008473
            ],
            [
              28.96857,
              41.008488
            ],
            [
              28.968588,
              41.008888
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "tower_beyazit_fire",
        "name": "Beyazıt Yangın Kulesi",
        "building": "yes",
        "historic": "tower",
        "style": "firetower",
        "height": 28,
        "levels": 8,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.9652,
              41.011712
            ],
            [
              28.965065,
              41.011611
            ],
            [
              28.964874,
              41.011611
            ],
            [
              28.96474,
              41.011712
            ],
            [
              28.96474,
              41.011856
            ],
            [
              28.964874,
              41.011958
            ],
            [
              28.965065,
              41.011958
            ],
            [
              28.9652,
              41.011856
            ],
            [
              28.9652,
              41.011712
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "col_cemberlitas",
        "name": "Çemberlitaş Sütunu",
        "historic": "monument",
        "style": "column",
        "height": 21.5,
        "levels": 6,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969963,
              41.008654
            ],
            [
              28.969875,
              41.008588
            ],
            [
              28.969751,
              41.008588
            ],
            [
              28.969663,
              41.008654
            ],
            [
              28.969663,
              41.008748
            ],
            [
              28.969751,
              41.008814
            ],
            [
              28.969875,
              41.008814
            ],
            [
              28.969963,
              41.008748
            ],
            [
              28.969963,
              41.008654
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "hamam_cemberlitas",
        "name": "Çemberlitaş Hamamı",
        "building": "yes",
        "style": "domed",
        "height": 8.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970272,
              41.008832
            ],
            [
              28.970894,
              41.008807
            ],
            [
              28.970869,
              41.008448
            ],
            [
              28.970247,
              41.008473
            ],
            [
              28.970272,
              41.008832
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "medrese_koprulu",
        "name": "Köprülü Kütüphanesi",
        "building": "yes",
        "style": "domed",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968597,
              41.008291
            ],
            [
              28.969095,
              41.008278
            ],
            [
              28.96908,
              41.007968
            ],
            [
              28.968583,
              41.007981
            ],
            [
              28.968597,
              41.008291
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_mercan",
        "name": "Zincirli Han",
        "building": "yes",
        "style": "han",
        "height": 8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969241,
              41.012115
            ],
            [
              28.969831,
              41.012177
            ],
            [
              28.969897,
              41.011821
            ],
            [
              28.969308,
              41.011759
            ],
            [
              28.969241,
              41.012115
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_valide",
        "name": "Büyük Valide Han",
        "building": "yes",
        "style": "han",
        "height": 8.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968925,
              41.012801
            ],
            [
              28.969625,
              41.012848
            ],
            [
              28.969653,
              41.012612
            ],
            [
              28.969383,
              41.012594
            ],
            [
              28.969403,
              41.012423
            ],
            [
              28.968972,
              41.012395
            ],
            [
              28.968925,
              41.012801
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_kurkculer",
        "name": "Kürkçüler Hanı",
        "building": "yes",
        "style": "han",
        "height": 8.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966585,
              41.012818
            ],
            [
              28.967242,
              41.012774
            ],
            [
              28.967216,
              41.012547
            ],
            [
              28.966968,
              41.012563
            ],
            [
              28.966949,
              41.0124
            ],
            [
              28.966539,
              41.012427
            ],
            [
              28.966585,
              41.012818
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_bodrum",
        "name": "Bodrum Hanı",
        "building": "yes",
        "style": "han",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965505,
              41.012106
            ],
            [
              28.966027,
              41.012037
            ],
            [
              28.96595,
              41.011707
            ],
            [
              28.965428,
              41.011777
            ],
            [
              28.965505,
              41.012106
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_cebeci",
        "name": "Cebeci Hanı",
        "building": "yes",
        "style": "han",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965516,
              41.012685
            ],
            [
              28.966052,
              41.012628
            ],
            [
              28.965993,
              41.012313
            ],
            [
              28.965457,
              41.012369
            ],
            [
              28.965516,
              41.012685
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_vezir",
        "name": "Vezir Hanı",
        "building": "yes",
        "style": "han",
        "height": 8.5,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970903,
              41.009959
            ],
            [
              28.971507,
              41.009991
            ],
            [
              28.971537,
              41.009673
            ],
            [
              28.970932,
              41.009641
            ],
            [
              28.970903,
              41.009959
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "han_kalcilar",
        "name": "Kalcılar Hanı",
        "building": "yes",
        "style": "han",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970975,
              41.011482
            ],
            [
              28.971497,
              41.011551
            ],
            [
              28.971572,
              41.011229
            ],
            [
              28.97105,
              41.01116
            ],
            [
              28.970975,
              41.011482
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "medrese_beyazit",
        "name": "Beyazıt Medresesi",
        "building": "yes",
        "style": "domed",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964306,
              41.009943
            ],
            [
              28.964791,
              41.009917
            ],
            [
              28.964768,
              41.009665
            ],
            [
              28.964282,
              41.00969
            ],
            [
              28.964306,
              41.009943
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_1",
        "name": "Çarşıkapı Şekercisi",
        "building": "yes",
        "style": "house",
        "height": 8.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966568,
              41.009588
            ],
            [
              28.967011,
              41.00957
            ],
            [
              28.966997,
              41.009358
            ],
            [
              28.966554,
              41.009376
            ],
            [
              28.966568,
              41.009588
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_2",
        "name": "Beyazıt Çay Ocağı",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.967096,
              41.009564
            ],
            [
              28.967507,
              41.009553
            ],
            [
              28.967497,
              41.009349
            ],
            [
              28.967086,
              41.00936
            ],
            [
              28.967096,
              41.009564
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_3",
        "name": "Divanyolu Kitabevi",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968519,
              41.00954
            ],
            [
              28.968952,
              41.009529
            ],
            [
              28.968942,
              41.009324
            ],
            [
              28.968509,
              41.009336
            ],
            [
              28.968519,
              41.00954
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_4",
        "name": "Nuruosmaniye Köşkü",
        "building": "yes",
        "style": "house",
        "height": 8.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969055,
              41.009524
            ],
            [
              28.969498,
              41.009512
            ],
            [
              28.969489,
              41.009308
            ],
            [
              28.969045,
              41.00932
            ],
            [
              28.969055,
              41.009524
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_5",
        "name": "Çemberlitaş Pasajı",
        "building": "yes",
        "style": "bazaar",
        "height": 8.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969604,
              41.009523
            ],
            [
              28.97009,
              41.009504
            ],
            [
              28.970076,
              41.009292
            ],
            [
              28.969589,
              41.009311
            ],
            [
              28.969604,
              41.009523
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_6",
        "name": "Büfe & Kahvehane",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970221,
              41.009506
            ],
            [
              28.970664,
              41.009489
            ],
            [
              28.97065,
              41.009285
            ],
            [
              28.970206,
              41.009302
            ],
            [
              28.970221,
              41.009506
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_7",
        "name": "Divanyolu Konağı",
        "building": "yes",
        "style": "house",
        "height": 8.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970794,
              41.009477
            ],
            [
              28.971226,
              41.00946
            ],
            [
              28.971212,
              41.009256
            ],
            [
              28.97078,
              41.009273
            ],
            [
              28.970794,
              41.009477
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_8",
        "name": "Sultanahmet Eczanesi",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971368,
              41.009436
            ],
            [
              28.971789,
              41.00942
            ],
            [
              28.971775,
              41.009216
            ],
            [
              28.971354,
              41.009232
            ],
            [
              28.971368,
              41.009436
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_9",
        "name": "Sahaflar Kahvesi",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965253,
              41.00964
            ],
            [
              28.965675,
              41.009624
            ],
            [
              28.96566,
              41.00942
            ],
            [
              28.965239,
              41.009437
            ],
            [
              28.965253,
              41.00964
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_10",
        "name": "Beyazıt Kırtasiye",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964685,
              41.009604
            ],
            [
              28.965106,
              41.009587
            ],
            [
              28.965093,
              41.009391
            ],
            [
              28.964671,
              41.009408
            ],
            [
              28.964685,
              41.009604
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_n_11",
        "name": "Üniversite Pastanesi",
        "building": "yes",
        "style": "house",
        "height": 8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964089,
              41.00962
            ],
            [
              28.964511,
              41.009603
            ],
            [
              28.964497,
              41.009408
            ],
            [
              28.964076,
              41.009424
            ],
            [
              28.964089,
              41.00962
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_1",
        "name": "Kumkapı Fırını",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.967058,
              41.008911
            ],
            [
              28.967491,
              41.0089
            ],
            [
              28.967481,
              41.008679
            ],
            [
              28.967048,
              41.008691
            ],
            [
              28.967058,
              41.008911
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_2",
        "name": "Gedikpaşa Konağı",
        "building": "yes",
        "style": "house",
        "height": 8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966512,
              41.008928
            ],
            [
              28.966955,
              41.008916
            ],
            [
              28.966945,
              41.008696
            ],
            [
              28.966502,
              41.008707
            ],
            [
              28.966512,
              41.008928
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_3",
        "name": "Tiyatro Caddesi Evi",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965941,
              41.008951
            ],
            [
              28.966395,
              41.008933
            ],
            [
              28.966379,
              41.008705
            ],
            [
              28.965925,
              41.008723
            ],
            [
              28.965941,
              41.008951
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_4",
        "name": "Beyazıt Hamamı Kalıntısı",
        "building": "yes",
        "style": "domed",
        "height": 8.4,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965288,
              41.008981
            ],
            [
              28.965807,
              41.00896
            ],
            [
              28.965788,
              41.008691
            ],
            [
              28.965269,
              41.008712
            ],
            [
              28.965288,
              41.008981
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_5",
        "name": "Ordu Caddesi Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96467,
              41.008984
            ],
            [
              28.965123,
              41.008966
            ],
            [
              28.965108,
              41.008737
            ],
            [
              28.964654,
              41.008755
            ],
            [
              28.96467,
              41.008984
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_6",
        "name": "Mithatpaşa Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964079,
              41.009012
            ],
            [
              28.964523,
              41.008995
            ],
            [
              28.964507,
              41.008774
            ],
            [
              28.964064,
              41.008792
            ],
            [
              28.964079,
              41.009012
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_7",
        "name": "Peykhane Konağı",
        "building": "yes",
        "style": "house",
        "height": 8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971033,
              41.008751
            ],
            [
              28.971476,
              41.008733
            ],
            [
              28.971461,
              41.008513
            ],
            [
              28.971018,
              41.008531
            ],
            [
              28.971033,
              41.008751
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "dv_s_8",
        "name": "Binbirdirek Evi",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971606,
              41.008726
            ],
            [
              28.972039,
              41.008709
            ],
            [
              28.972023,
              41.008489
            ],
            [
              28.971591,
              41.008506
            ],
            [
              28.971606,
              41.008726
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_1",
        "name": "Kadırga Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969337,
              41.008352
            ],
            [
              28.969758,
              41.00834
            ],
            [
              28.969748,
              41.008112
            ],
            [
              28.969326,
              41.008123
            ],
            [
              28.969337,
              41.008352
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_2",
        "name": "Piyer Loti Sokak Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969934,
              41.00833
            ],
            [
              28.970356,
              41.008313
            ],
            [
              28.970341,
              41.008093
            ],
            [
              28.969919,
              41.00811
            ],
            [
              28.969934,
              41.00833
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_3",
        "name": "Klodfarer Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970522,
              41.008311
            ],
            [
              28.970954,
              41.008299
            ],
            [
              28.970944,
              41.008071
            ],
            [
              28.970511,
              41.008082
            ],
            [
              28.970522,
              41.008311
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_4",
        "name": "Dizdariye Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971125,
              41.008293
            ],
            [
              28.971547,
              41.008276
            ],
            [
              28.971531,
              41.008048
            ],
            [
              28.971109,
              41.008065
            ],
            [
              28.971125,
              41.008293
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_5",
        "name": "Eminsinan Konağı",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969128,
              41.007932
            ],
            [
              28.969528,
              41.007927
            ],
            [
              28.969523,
              41.007715
            ],
            [
              28.969123,
              41.00772
            ],
            [
              28.969128,
              41.007932
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_6",
        "name": "Bostan Sokak Evi",
        "building": "yes",
        "style": "house",
        "height": 6.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.969699,
              41.007918
            ],
            [
              28.970099,
              41.007908
            ],
            [
              28.970089,
              41.007696
            ],
            [
              28.969689,
              41.007706
            ],
            [
              28.969699,
              41.007918
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_7",
        "name": "Sahil Yolu Köşkü",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970289,
              41.007902
            ],
            [
              28.9707,
              41.007891
            ],
            [
              28.97069,
              41.007679
            ],
            [
              28.970279,
              41.00769
            ],
            [
              28.970289,
              41.007902
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_8",
        "name": "Gedikpaşa Kunduracıları",
        "building": "yes",
        "style": "bazaar",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966929,
              41.008499
            ],
            [
              28.967405,
              41.008487
            ],
            [
              28.967394,
              41.00825
            ],
            [
              28.966918,
              41.008263
            ],
            [
              28.966929,
              41.008499
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_9",
        "name": "Tuzcu Sokak Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966328,
              41.008507
            ],
            [
              28.966761,
              41.008495
            ],
            [
              28.96675,
              41.008267
            ],
            [
              28.966317,
              41.008278
            ],
            [
              28.966328,
              41.008507
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_10",
        "name": "Kumkapı Balıkçı Evi",
        "building": "yes",
        "style": "house",
        "height": 6.9,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965703,
              41.008518
            ],
            [
              28.966146,
              41.0085
            ],
            [
              28.96613,
              41.008272
            ],
            [
              28.965687,
              41.00829
            ],
            [
              28.965703,
              41.008518
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_11",
        "name": "Nişanca Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965081,
              41.008534
            ],
            [
              28.965524,
              41.008517
            ],
            [
              28.965508,
              41.008288
            ],
            [
              28.965065,
              41.008306
            ],
            [
              28.965081,
              41.008534
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_12",
        "name": "Balipaşa Evi",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964496,
              41.008554
            ],
            [
              28.964918,
              41.008538
            ],
            [
              28.964902,
              41.008317
            ],
            [
              28.964481,
              41.008334
            ],
            [
              28.964496,
              41.008554
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_13",
        "name": "Marmara Köşkü",
        "building": "yes",
        "style": "house",
        "height": 6.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966931,
              41.008034
            ],
            [
              28.967342,
              41.008029
            ],
            [
              28.967337,
              41.007817
            ],
            [
              28.966926,
              41.007822
            ],
            [
              28.966931,
              41.008034
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_14",
        "name": "Çatladıkapı Evi",
        "building": "yes",
        "style": "house",
        "height": 6.5,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966338,
              41.008025
            ],
            [
              28.966749,
              41.008014
            ],
            [
              28.96674,
              41.007802
            ],
            [
              28.966329,
              41.007813
            ],
            [
              28.966338,
              41.008025
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_15",
        "name": "Yenikapı Konağı",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965711,
              41.008041
            ],
            [
              28.966133,
              41.00803
            ],
            [
              28.966123,
              41.007818
            ],
            [
              28.965701,
              41.007829
            ],
            [
              28.965711,
              41.008041
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "sc_16",
        "name": "Kumkapı Meyhanesi",
        "building": "yes",
        "style": "house",
        "height": 6.4,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965089,
              41.008078
            ],
            [
              28.96551,
              41.008067
            ],
            [
              28.9655,
              41.007846
            ],
            [
              28.965078,
              41.007858
            ],
            [
              28.965089,
              41.008078
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_1",
        "name": "Mercan Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965265,
              41.011299
            ],
            [
              28.965675,
              41.011272
            ],
            [
              28.965648,
              41.011044
            ],
            [
              28.965239,
              41.011071
            ],
            [
              28.965265,
              41.011299
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_2",
        "name": "Tahtakale Deposu",
        "building": "yes",
        "style": "bazaar",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965203,
              41.010909
            ],
            [
              28.965624,
              41.010887
            ],
            [
              28.965603,
              41.010659
            ],
            [
              28.965182,
              41.010681
            ],
            [
              28.965203,
              41.010909
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_3",
        "name": "Fuatpaşa Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96464,
              41.01122
            ],
            [
              28.96506,
              41.011187
            ],
            [
              28.965028,
              41.01096
            ],
            [
              28.964609,
              41.010993
            ],
            [
              28.96464,
              41.01122
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_4",
        "name": "Süleymaniye Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964099,
              41.011077
            ],
            [
              28.964519,
              41.011044
            ],
            [
              28.964487,
              41.010817
            ],
            [
              28.964068,
              41.01085
            ],
            [
              28.964099,
              41.011077
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_5",
        "name": "Darülfünun Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964061,
              41.010627
            ],
            [
              28.964493,
              41.010605
            ],
            [
              28.964471,
              41.010368
            ],
            [
              28.964039,
              41.010391
            ],
            [
              28.964061,
              41.010627
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_6",
        "name": "Bakırcılar Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964049,
              41.010251
            ],
            [
              28.964448,
              41.01023
            ],
            [
              28.96443,
              41.010034
            ],
            [
              28.96403,
              41.010055
            ],
            [
              28.964049,
              41.010251
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_7",
        "name": "Tiryaki Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964099,
              41.011584
            ],
            [
              28.964518,
              41.01155
            ],
            [
              28.964488,
              41.011331
            ],
            [
              28.964068,
              41.011364
            ],
            [
              28.964099,
              41.011584
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_8",
        "name": "Mimar Ağa Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96489,
              41.012593
            ],
            [
              28.965308,
              41.012549
            ],
            [
              28.965266,
              41.012322
            ],
            [
              28.964848,
              41.012367
            ],
            [
              28.96489,
              41.012593
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_9",
        "name": "Mercan Yokuşu Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966187,
              41.012299
            ],
            [
              28.966605,
              41.012255
            ],
            [
              28.966566,
              41.012045
            ],
            [
              28.966148,
              41.012089
            ],
            [
              28.966187,
              41.012299
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_10",
        "name": "Uzunçarşı Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966091,
              41.013018
            ],
            [
              28.966532,
              41.012983
            ],
            [
              28.9665,
              41.012755
            ],
            [
              28.966059,
              41.01279
            ],
            [
              28.966091,
              41.013018
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "bw_11",
        "name": "Rüstempaşa Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966901,
              41.013151
            ],
            [
              28.967333,
              41.013128
            ],
            [
              28.967313,
              41.012908
            ],
            [
              28.966881,
              41.012931
            ],
            [
              28.966901,
              41.013151
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_1",
        "name": "Mahmutpaşa Çarşısı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.9,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970017,
              41.011685
            ],
            [
              28.970488,
              41.011735
            ],
            [
              28.970529,
              41.011516
            ],
            [
              28.970057,
              41.011466
            ],
            [
              28.970017,
              41.011685
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_2",
        "name": "Hobyar Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970682,
              41.011768
            ],
            [
              28.971121,
              41.011815
            ],
            [
              28.971162,
              41.011596
            ],
            [
              28.970723,
              41.01155
            ],
            [
              28.970682,
              41.011768
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_3",
        "name": "Cağaloğlu Matbaası",
        "building": "yes",
        "style": "house",
        "height": 8.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971538,
              41.010961
            ],
            [
              28.971958,
              41.010989
            ],
            [
              28.971984,
              41.010769
            ],
            [
              28.971563,
              41.010742
            ],
            [
              28.971538,
              41.010961
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_4",
        "name": "Babıali Konağı",
        "building": "yes",
        "style": "house",
        "height": 8.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971583,
              41.010461
            ],
            [
              28.972025,
              41.010485
            ],
            [
              28.972047,
              41.010249
            ],
            [
              28.971605,
              41.010225
            ],
            [
              28.971583,
              41.010461
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_5",
        "name": "Şeref Efendi Evi",
        "building": "yes",
        "style": "house",
        "height": 8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971643,
              41.009988
            ],
            [
              28.972074,
              41.010011
            ],
            [
              28.972096,
              41.009783
            ],
            [
              28.971664,
              41.00976
            ],
            [
              28.971643,
              41.009988
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_6",
        "name": "Nuruosmaniye Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.97032,
              41.009969
            ],
            [
              28.970741,
              41.009997
            ],
            [
              28.970766,
              41.009777
            ],
            [
              28.970346,
              41.009749
            ],
            [
              28.97032,
              41.009969
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_7",
        "name": "Tarakçılar Evi",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970899,
              41.012603
            ],
            [
              28.971325,
              41.01266
            ],
            [
              28.971378,
              41.012435
            ],
            [
              28.970952,
              41.012378
            ],
            [
              28.970899,
              41.012603
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_8",
        "name": "Alacahamam Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970227,
              41.012789
            ],
            [
              28.970656,
              41.012835
            ],
            [
              28.970697,
              41.012616
            ],
            [
              28.970268,
              41.012571
            ],
            [
              28.970227,
              41.012789
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_9",
        "name": "Tahtakale Baharatçı",
        "building": "yes",
        "style": "bazaar",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96968,
              41.01308
            ],
            [
              28.970132,
              41.013116
            ],
            [
              28.970162,
              41.012897
            ],
            [
              28.96971,
              41.012861
            ],
            [
              28.96968,
              41.01308
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_10",
        "name": "Çakmakçılar Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968586,
              41.01314
            ],
            [
              28.969017,
              41.013163
            ],
            [
              28.969038,
              41.012943
            ],
            [
              28.968606,
              41.01292
            ],
            [
              28.968586,
              41.01314
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_11",
        "name": "İranlılar Hanı",
        "building": "yes",
        "style": "han",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970934,
              41.012206
            ],
            [
              28.971435,
              41.012272
            ],
            [
              28.971505,
              41.011975
            ],
            [
              28.971004,
              41.011908
            ],
            [
              28.970934,
              41.012206
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_12",
        "name": "Fincancılar Hanı",
        "building": "yes",
        "style": "han",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968455,
              41.012688
            ],
            [
              28.968844,
              41.012709
            ],
            [
              28.968865,
              41.012472
            ],
            [
              28.968477,
              41.012452
            ],
            [
              28.968455,
              41.012688
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_13",
        "name": "Kuyucular Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.967567,
              41.012851
            ],
            [
              28.967956,
              41.012841
            ],
            [
              28.967946,
              41.012637
            ],
            [
              28.967557,
              41.012647
            ],
            [
              28.967567,
              41.012851
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "ne_14",
        "name": "Çiçek Pazarı Evi",
        "building": "yes",
        "style": "house",
        "height": 7,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968044,
              41.012841
            ],
            [
              28.968433,
              41.012851
            ],
            [
              28.968443,
              41.012647
            ],
            [
              28.968054,
              41.012637
            ],
            [
              28.968044,
              41.012841
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_1",
        "name": "Cemal Nadir Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970217,
              41.010781
            ],
            [
              28.970573,
              41.01081
            ],
            [
              28.970599,
              41.010623
            ],
            [
              28.970243,
              41.010595
            ],
            [
              28.970217,
              41.010781
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_3",
        "name": "Balkapanı Konağı",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.966508,
              41.011461
            ],
            [
              28.966819,
              41.011428
            ],
            [
              28.966786,
              41.01125
            ],
            [
              28.966475,
              41.011283
            ],
            [
              28.966508,
              41.011461
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_4",
        "name": "Zindankapı Evi",
        "building": "yes",
        "style": "house",
        "height": 6.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965242,
              41.013064
            ],
            [
              28.965668,
              41.013008
            ],
            [
              28.965617,
              41.012791
            ],
            [
              28.965191,
              41.012847
            ],
            [
              28.965242,
              41.013064
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_5",
        "name": "Sirkeci Evi",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971473,
              41.011824
            ],
            [
              28.971889,
              41.01188
            ],
            [
              28.97194,
              41.011662
            ],
            [
              28.971524,
              41.011607
            ],
            [
              28.971473,
              41.011824
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_6",
        "name": "Bab-ı Hümayun Evi",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.972084,
              41.011235
            ],
            [
              28.972481,
              41.011277
            ],
            [
              28.97252,
              41.011067
            ],
            [
              28.972123,
              41.011025
            ],
            [
              28.972084,
              41.011235
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_7",
        "name": "Aksaray Köşkü",
        "building": "yes",
        "style": "house",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96353,
              41.010149
            ],
            [
              28.96394,
              41.010128
            ],
            [
              28.96392,
              41.009908
            ],
            [
              28.96351,
              41.009929
            ],
            [
              28.96353,
              41.010149
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_8",
        "name": "Vezneciler Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.4,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963557,
              41.010802
            ],
            [
              28.963968,
              41.010781
            ],
            [
              28.963947,
              41.010561
            ],
            [
              28.963537,
              41.010583
            ],
            [
              28.963557,
              41.010802
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_9",
        "name": "Laleli Konağı",
        "building": "yes",
        "style": "house",
        "height": 7.6,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963554,
              41.00971
            ],
            [
              28.963965,
              41.009693
            ],
            [
              28.96395,
              41.00949
            ],
            [
              28.96354,
              41.009506
            ],
            [
              28.963554,
              41.00971
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_10",
        "name": "Sultanahmet Köşkü",
        "building": "yes",
        "style": "house",
        "height": 7.8,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971968,
              41.009452
            ],
            [
              28.972379,
              41.009436
            ],
            [
              28.972365,
              41.009232
            ],
            [
              28.971954,
              41.009249
            ],
            [
              28.971968,
              41.009452
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_12",
        "name": "Yalı Köşkü",
        "building": "yes",
        "style": "house",
        "height": 6.4,
        "levels": 2,
        "warmPlaster": false
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.970857,
              41.007882
            ],
            [
              28.971268,
              41.007871
            ],
            [
              28.971258,
              41.007667
            ],
            [
              28.970847,
              41.007678
            ],
            [
              28.970857,
              41.007882
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "in_13",
        "name": "Sahil Hamamı",
        "building": "yes",
        "style": "domed",
        "height": 7.2,
        "levels": 2,
        "warmPlaster": true
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.964456,
              41.008099
            ],
            [
              28.9649,
              41.008087
            ],
            [
              28.964888,
              41.007834
            ],
            [
              28.964445,
              41.007846
            ],
            [
              28.964456,
              41.008099
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_n_w",
        "name": "Suriçi Kuzey Surları (Batı)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 8.4,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.965257,
              41.013653
            ],
            [
              28.967086,
              41.013508
            ],
            [
              28.967064,
              41.013345
            ],
            [
              28.965234,
              41.01349
            ],
            [
              28.965257,
              41.013653
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_n_e",
        "name": "Suriçi Kuzey Surları (Doğu)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 8.2,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.968914,
              41.013508
            ],
            [
              28.970743,
              41.013653
            ],
            [
              28.970766,
              41.01349
            ],
            [
              28.968936,
              41.013345
            ],
            [
              28.968914,
              41.013508
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_nw",
        "name": "Yedikule Suru (KB)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 7.4,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963839,
              41.012918
            ],
            [
              28.964723,
              41.012317
            ],
            [
              28.964586,
              41.012202
            ],
            [
              28.963701,
              41.012803
            ],
            [
              28.963839,
              41.012918
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_ne",
        "name": "Sur-u Sultani (KD)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 7.2,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.971547,
              41.012195
            ],
            [
              28.972432,
              41.012796
            ],
            [
              28.97257,
              41.01268
            ],
            [
              28.971685,
              41.012079
            ],
            [
              28.971547,
              41.012195
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_w_s",
        "name": "Yedikule Suru (Batı)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 6.8,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963411,
              41.008889
            ],
            [
              28.963487,
              41.008075
            ],
            [
              28.963282,
              41.008064
            ],
            [
              28.963206,
              41.008879
            ],
            [
              28.963411,
              41.008889
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "wall_e_s",
        "name": "Sur-u Sultani (Doğu)",
        "barrier": "city_wall",
        "style": "wall",
        "height": 6.6,
        "levels": 2
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.972517,
              41.008034
            ],
            [
              28.972585,
              41.008767
            ],
            [
              28.97279,
              41.008756
            ],
            [
              28.972722,
              41.008023
            ],
            [
              28.972517,
              41.008034
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "twr_nw",
        "name": "Kuzeybatı Burcu",
        "historic": "tower",
        "style": "tower",
        "height": 12.2,
        "levels": 3
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963695,
              41.013057
            ],
            [
              28.963554,
              41.012951
            ],
            [
              28.963355,
              41.012951
            ],
            [
              28.963215,
              41.013057
            ],
            [
              28.963215,
              41.013207
            ],
            [
              28.963355,
              41.013313
            ],
            [
              28.963554,
              41.013313
            ],
            [
              28.963695,
              41.013207
            ],
            [
              28.963695,
              41.013057
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "twr_ne",
        "name": "Kuzeydoğu Burcu",
        "historic": "tower",
        "style": "tower",
        "height": 11.8,
        "levels": 3
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.972894,
              41.012893
            ],
            [
              28.972753,
              41.012787
            ],
            [
              28.972554,
              41.012787
            ],
            [
              28.972414,
              41.012893
            ],
            [
              28.972414,
              41.013043
            ],
            [
              28.972554,
              41.013149
            ],
            [
              28.972753,
              41.013149
            ],
            [
              28.972894,
              41.013043
            ],
            [
              28.972894,
              41.012893
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "twr_n_center",
        "name": "Büyük Kuzey Burcu",
        "historic": "tower",
        "style": "tower",
        "height": 13.8,
        "levels": 4
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.96829,
              41.013613
            ],
            [
              28.96812,
              41.013484
            ],
            [
              28.96788,
              41.013484
            ],
            [
              28.96771,
              41.013613
            ],
            [
              28.96771,
              41.013794
            ],
            [
              28.96788,
              41.013922
            ],
            [
              28.96812,
              41.013922
            ],
            [
              28.96829,
              41.013794
            ],
            [
              28.96829,
              41.013613
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "twr_sw",
        "name": "Yedikule Güneybatı Burcu",
        "historic": "tower",
        "style": "tower",
        "height": 10.6,
        "levels": 3
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.963685,
              41.007752
            ],
            [
              28.96355,
              41.00765
            ],
            [
              28.963359,
              41.00765
            ],
            [
              28.963225,
              41.007752
            ],
            [
              28.963225,
              41.007895
            ],
            [
              28.963359,
              41.007997
            ],
            [
              28.96355,
              41.007997
            ],
            [
              28.963685,
              41.007895
            ],
            [
              28.963685,
              41.007752
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "twr_se",
        "name": "Ahırkapı Güneydoğu Burcu",
        "historic": "tower",
        "style": "tower",
        "height": 10.4,
        "levels": 3
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              28.972775,
              41.007711
            ],
            [
              28.972641,
              41.007609
            ],
            [
              28.97245,
              41.007609
            ],
            [
              28.972315,
              41.007711
            ],
            [
              28.972315,
              41.007854
            ],
            [
              28.97245,
              41.007956
            ],
            [
              28.972641,
              41.007956
            ],
            [
              28.972775,
              41.007854
            ],
            [
              28.972775,
              41.007711
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Divanyolu Caddesi",
        "highway": "primary",
        "roadKind": "avenue",
        "width": 8.6
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.963346,
            41.009273
          ],
          [
            28.964537,
            41.009236
          ],
          [
            28.965727,
            41.009195
          ],
          [
            28.966918,
            41.009159
          ],
          [
            28.968,
            41.00913
          ],
          [
            28.969082,
            41.009097
          ],
          [
            28.970273,
            41.009057
          ],
          [
            28.971463,
            41.009012
          ],
          [
            28.972654,
            41.008967
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "T1 Tramvay Hattı (Bağcılar–Kabataş)",
        "railway": "tram",
        "roadKind": "tram",
        "width": 3.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.963346,
            41.009273
          ],
          [
            28.964537,
            41.009236
          ],
          [
            28.965727,
            41.009195
          ],
          [
            28.966918,
            41.009159
          ],
          [
            28.968,
            41.00913
          ],
          [
            28.969082,
            41.009097
          ],
          [
            28.970273,
            41.009057
          ],
          [
            28.971463,
            41.009012
          ],
          [
            28.972654,
            41.008967
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Güney İskele Yolu",
        "highway": "pedestrian",
        "roadKind": "cobble",
        "width": 7.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.968,
            41.009702
          ],
          [
            28.968,
            41.00913
          ],
          [
            28.968,
            41.008232
          ],
          [
            28.968,
            41.007293
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Kuzey Kapalıçarşı Çıkışı",
        "highway": "pedestrian",
        "roadKind": "cobble",
        "width": 6.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.968,
            41.011498
          ],
          [
            28.968,
            41.012397
          ],
          [
            28.968,
            41.013213
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Kalpakçılarbaşı Caddesi",
        "highway": "pedestrian",
        "roadKind": "cobble",
        "width": 5.8
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.965294,
            41.009824
          ],
          [
            28.966701,
            41.010069
          ],
          [
            28.967026,
            41.0106
          ],
          [
            28.968974,
            41.0106
          ],
          [
            28.969353,
            41.01011
          ],
          [
            28.970489,
            41.01011
          ],
          [
            28.971463,
            41.01011
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Nuruosmaniye Caddesi",
        "highway": "secondary",
        "roadKind": "cobble",
        "width": 5.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.970489,
            41.01011
          ],
          [
            28.970164,
            41.00962
          ],
          [
            28.970056,
            41.009065
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Mahmutpaşa Yokuşu",
        "highway": "secondary",
        "roadKind": "cobble",
        "width": 5.2
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.96892,
            41.01158
          ],
          [
            28.969515,
            41.012274
          ],
          [
            28.970164,
            41.012887
          ],
          [
            28.97103,
            41.013132
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Fuatpaşa / Mercan Caddesi",
        "highway": "secondary",
        "roadKind": "cobble",
        "width": 5
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.96708,
            41.01158
          ],
          [
            28.966268,
            41.011988
          ],
          [
            28.965511,
            41.012233
          ],
          [
            28.964537,
            41.012152
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Sahaflar Yolu",
        "highway": "pedestrian",
        "roadKind": "cobble",
        "width": 4.8
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.966701,
            41.0106
          ],
          [
            28.965727,
            41.010437
          ],
          [
            28.965511,
            41.009865
          ],
          [
            28.965619,
            41.009212
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Batı Sur Yolu",
        "highway": "track",
        "roadKind": "dirt",
        "width": 4.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.965619,
            41.009212
          ],
          [
            28.964645,
            41.008232
          ],
          [
            28.965727,
            41.007578
          ],
          [
            28.967459,
            41.007497
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Doğu Sahil Patikası",
        "highway": "track",
        "roadKind": "dirt",
        "width": 4.4
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.970056,
            41.009048
          ],
          [
            28.970922,
            41.008477
          ],
          [
            28.971463,
            41.007905
          ],
          [
            28.970164,
            41.007538
          ],
          [
            28.968541,
            41.007497
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Kuzeybatı Sur Yolu",
        "highway": "track",
        "roadKind": "dirt",
        "width": 4.2
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.964537,
            41.012152
          ],
          [
            28.964104,
            41.011335
          ],
          [
            28.963996,
            41.01011
          ],
          [
            28.963996,
            41.009212
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Kuzeydoğu Sur Yolu",
        "highway": "track",
        "roadKind": "dirt",
        "width": 4.2
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            28.97103,
            41.013132
          ],
          [
            28.971788,
            41.012152
          ],
          [
            28.971896,
            41.011008
          ],
          [
            28.972004,
            41.009702
          ],
          [
            28.972004,
            41.009008
          ]
        ]
      }
    }
  ]
};

export const ISTANBUL_2000S_LANDMARKS: OsmLandmarkSpec[] = [
  {
    "id": "lm_kapalicarsi",
    "name": "Kapalıçarşı",
    "x": 0,
    "z": 0,
    "kind": "bazaar",
    "streetLabel": "KAPALIÇARŞI MEYDANI"
  },
  {
    "id": "lm_cevahir",
    "name": "Cevahir Bedesteni",
    "x": 32.5,
    "z": -4.5,
    "kind": "bazaar",
    "streetLabel": "CEVAHİR BEDESTENİ"
  },
  {
    "id": "lm_sandal",
    "name": "Sandal Bedesteni",
    "x": 46.5,
    "z": -13,
    "kind": "bazaar",
    "streetLabel": "SANDAL BEDESTENİ"
  },
  {
    "id": "lm_cuhacilar",
    "name": "Çuhacılar Hanı",
    "x": -33,
    "z": -10.5,
    "kind": "han",
    "streetLabel": "ÇUHACILAR HANI"
  },
  {
    "id": "lm_sahaflar",
    "name": "Sahaflar Çarşısı",
    "x": -34.5,
    "z": 5.5,
    "kind": "bazaar",
    "streetLabel": "SAHAFLAR ÇARŞISI"
  },
  {
    "id": "lm_nuruosmaniye",
    "name": "Nuruosmaniye Camii",
    "x": 56.5,
    "z": 5.5,
    "kind": "mosque",
    "streetLabel": "NURUOSMANİYE CD."
  },
  {
    "id": "lm_beyazit",
    "name": "Beyazıt Camii",
    "x": -55.5,
    "z": 9.5,
    "kind": "mosque",
    "streetLabel": "BEYAZIT MEYDANI"
  },
  {
    "id": "lm_yangin_kulesi",
    "name": "Beyazıt Yangın Kulesi",
    "x": -56,
    "z": -29,
    "kind": "tower",
    "streetLabel": "BEYAZIT KULESİ"
  },
  {
    "id": "lm_cemberlitas",
    "name": "Çemberlitaş Sütunu",
    "x": 33.5,
    "z": 46.5,
    "kind": "column",
    "streetLabel": "ÇEMBERLİTAŞ"
  },
  {
    "id": "lm_divanyolu",
    "name": "Divanyolu / T1",
    "x": 0,
    "z": 36,
    "kind": "square",
    "streetLabel": "DİVANYOLU CD."
  },
  {
    "id": "lm_stop_cemberlitas",
    "name": "Çemberlitaş Durağı",
    "x": 28.5,
    "z": 32.8,
    "kind": "tram_stop",
    "streetLabel": "T1 ÇEMBERLİTAŞ"
  },
  {
    "id": "lm_stop_beyazit",
    "name": "Beyazıt Durağı",
    "x": -42.5,
    "z": 29.8,
    "kind": "tram_stop",
    "streetLabel": "T1 BEYAZIT"
  },
  {
    "id": "lm_mahmutpasa",
    "name": "Mahmutpaşa Yokuşu",
    "x": 34,
    "z": -38,
    "kind": "gate",
    "streetLabel": "MAHMUTPAŞA"
  },
  {
    "id": "lm_gate_n",
    "name": "Kapalıçarşı Kapısı",
    "x": 0,
    "z": -26,
    "kind": "gate",
    "streetLabel": "KAPALIÇARŞI"
  },
  {
    "id": "lm_iskele",
    "name": "Suriçi İskelesi",
    "x": 0,
    "z": 79,
    "kind": "fountain",
    "streetLabel": "SAHİL / İSKELE"
  }
];

export const ISTANBUL_2000S_PROPS: OsmPropAnchor[] = [
  {
    "id": "prop_sign_divanyolu",
    "kind": "street_sign",
    "x": 7.4,
    "z": 31.8,
    "rotationY": 0,
    "label": "DİVANYOLU CD."
  },
  {
    "id": "prop_sign_kapalicarsi",
    "kind": "street_sign",
    "x": -7.4,
    "z": 22.8,
    "rotationY": 0.25,
    "label": "KAPALIÇARŞI"
  },
  {
    "id": "prop_sign_cemberlitas",
    "kind": "street_sign",
    "x": 26.8,
    "z": 42.2,
    "rotationY": -0.15,
    "label": "ÇEMBERLİTAŞ"
  },
  {
    "id": "prop_sign_nuruosmaniye",
    "kind": "street_sign",
    "x": 43.2,
    "z": 20.5,
    "rotationY": -0.5,
    "label": "NURUOSMANİYE CD."
  },
  {
    "id": "prop_sign_beyazit",
    "kind": "street_sign",
    "x": -37.2,
    "z": 26.6,
    "rotationY": 0.2,
    "label": "BEYAZIT MEYDANI"
  },
  {
    "id": "prop_sign_mahmutpasa",
    "kind": "street_sign",
    "x": 9.2,
    "z": -24.5,
    "rotationY": -0.35,
    "label": "MAHMUTPAŞA"
  },
  {
    "id": "prop_simit_plaza",
    "kind": "simit_cart",
    "x": 9.5,
    "z": 24.5,
    "rotationY": -0.35,
    "label": "TAZE SİMİT"
  },
  {
    "id": "prop_simit_cemberlitas",
    "kind": "simit_cart",
    "x": 29,
    "z": 44.5,
    "rotationY": 0.4,
    "label": "SİMİT"
  },
  {
    "id": "prop_simit_beyazit",
    "kind": "simit_cart",
    "x": -31.5,
    "z": 30,
    "rotationY": 0.2,
    "label": "SİMİT"
  },
  {
    "id": "prop_simit_iskele",
    "kind": "simit_cart",
    "x": -7.2,
    "z": 73.5,
    "rotationY": 1.2,
    "label": "İSK. SİMİT"
  },
  {
    "id": "prop_taxi_1",
    "kind": "taxi",
    "x": -16.5,
    "z": 32.2,
    "rotationY": 0.04,
    "label": "34 TKS 14"
  },
  {
    "id": "prop_taxi_2",
    "kind": "taxi",
    "x": 18.5,
    "z": 40.8,
    "rotationY": 3.181592653589793,
    "label": "34 TKS 82"
  },
  {
    "id": "prop_taxi_3",
    "kind": "taxi",
    "x": -53.5,
    "z": 37.8,
    "rotationY": 0.04,
    "label": "34 TKS 37"
  },
  {
    "id": "prop_taxi_4",
    "kind": "taxi",
    "x": 8.8,
    "z": 68,
    "rotationY": -1.5707963267948966,
    "label": "34 TKS 09"
  },
  {
    "id": "prop_ptt_1",
    "kind": "ptt_booth",
    "x": 10.6,
    "z": 31.2,
    "rotationY": 0,
    "label": "PTT"
  },
  {
    "id": "prop_ptt_2",
    "kind": "ptt_booth",
    "x": -29.2,
    "z": 31.2,
    "rotationY": 0,
    "label": "PTT"
  },
  {
    "id": "prop_iett_cemberlitas",
    "kind": "iett_stop",
    "x": 28.5,
    "z": 32.6,
    "rotationY": 0.04,
    "label": "T1 ÇEMBERLİTAŞ"
  },
  {
    "id": "prop_iett_beyazit",
    "kind": "iett_stop",
    "x": -42.5,
    "z": 29.8,
    "rotationY": 0.04,
    "label": "T1 BEYAZIT"
  },
  {
    "id": "prop_tea_1",
    "kind": "tea_corner",
    "x": 19.5,
    "z": 23,
    "rotationY": -0.4,
    "label": "ÇAY OCAĞI"
  },
  {
    "id": "prop_tea_2",
    "kind": "tea_corner",
    "x": -20.5,
    "z": 18.2,
    "rotationY": 0.5,
    "label": "ÇAY OCAĞI"
  },
  {
    "id": "prop_tea_3",
    "kind": "tea_corner",
    "x": 40.5,
    "z": 43.2,
    "rotationY": 0.1,
    "label": "ÇEMBERLİTAŞ ÇAY"
  },
  {
    "id": "prop_tea_4",
    "kind": "tea_corner",
    "x": 7.4,
    "z": 74.5,
    "rotationY": -1.1,
    "label": "İSKELE ÇAY"
  },
  {
    "id": "prop_bin_1",
    "kind": "trash_bin",
    "x": 6.8,
    "z": 29.2,
    "rotationY": 0
  },
  {
    "id": "prop_bin_2",
    "kind": "trash_bin",
    "x": -6.8,
    "z": 29.2,
    "rotationY": 0
  },
  {
    "id": "prop_bin_3",
    "kind": "trash_bin",
    "x": 35.8,
    "z": 42.5,
    "rotationY": 0
  },
  {
    "id": "prop_bin_4",
    "kind": "trash_bin",
    "x": -45.5,
    "z": 29.8,
    "rotationY": 0
  },
  {
    "id": "prop_tram_t1",
    "kind": "tram_car",
    "x": -8,
    "z": 35.7,
    "rotationY": -0.044,
    "label": "T1 ZEYTİNBURNU-KABATAŞ"
  }
];
