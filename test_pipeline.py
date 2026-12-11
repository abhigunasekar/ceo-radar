import unittest,ingest as r
from unittest.mock import patch
class Tests(unittest.TestCase):
 def test_seed(self):
  r.seed()
  self.assertTrue(all(p['company'] in r.companies for p in r.people.values()))
  self.assertGreaterEqual(len(r.companies),26)
 def test_jobs(self):
  with patch.object(r,'jobs',{}),patch.object(r,'get',return_value='{"jobs":[{"title":"Chief of Staff","id":"1","applyUrl":"https://example.org/apply"}]}'):
   feed=r.parse('a:test')
   for data in [feed,feed,None]:r.reconcile('test','a:test',data)
   self.assertEqual(len(r.jobs),1)
   self.assertTrue(r.jobs['a:test/1']['active'])
   r.reconcile('test','a:test',{})
   self.assertFalse(r.jobs['a:test/1']['active'])
 def test_data(self):
  self.assertTrue(all(j['source'].startswith('https://') and j['company'] in r.companies for j in r.jobs.values()))
 def test_leadership(self):
  from leadership import profiles
  page='<script type="application/ld+json">{"@type":"Person","name":"Test Person","jobTitle":"CEO","description":"MBA from Harvard Business School in 2010. Joined Example in 2020 from McKinsey."}</script>'
  item=dict(profiles(page,'https://example.org','Example','2026-01-01',r.clean))['Test Person']
  self.assertEqual(item['possibleExit'],'2020')
  self.assertTrue(item['hbs'])
  self.assertNotIn('direct',item)
