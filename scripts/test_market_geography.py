import unittest
from build_market_geography import build

class GeographyTests(unittest.TestCase):
    def test_regions_and_missing(self):
        row = {"observed_at":"2026-11-27T10:00:00Z","coverage":"test",
               "country_associations":{"IN":1,"PK":1,"ID":1},
               "country_by_project_family":{"Ads Quality Rating":{"IN":1,"PK":1,"ID":1}},
               "geographic_listings":[
                 {"id":"a","family":"Ads Quality Rating","countries":["IN","PK","ID"],"geography_status":"mapped"},
                 {"id":"b","family":"Ads Quality Rating","countries":[],"geography_status":"unknown"}]}
        result=build({"weeks":[{"week":"2026-W48","friday":"2026-11-27","vendors":{"A":row,"B":None}}]})
        v=result["weeks"][0]["vendors"]
        self.assertIsNone(v["B"])
        self.assertEqual(v["A"]["regions_by_family"]["Ads Quality Rating"],{"South Asia":1,"Southeast Asia":1})
        self.assertEqual(v["A"]["geographic_status_by_family"]["Ads Quality Rating"]["no_country"],1)
        self.assertEqual(v["A"]["geographic_status_by_family"]["Ads Quality Rating"]["mapped"],1)
        self.assertEqual(v["A"]["geographic_status_by_family"]["Ads Quality Rating"]["no_country_statuses"]["unknown"],1)
        row["country_associations"]["IN"]=2
        with self.assertRaises(ValueError):
            build({"weeks":[{"week":"2026-W48","friday":"2026-11-27","vendors":{"A":row}}]})

if __name__=="__main__":
    unittest.main()
