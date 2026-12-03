from django.contrib.auth import get_user_model
from django.test import Client, SimpleTestCase, TestCase


class MuseumApiTests(SimpleTestCase):
    def test_catalogue_has_unique_ids(self):
        response = self.client.get('/api/exhibits/')
        self.assertEqual(response.status_code, 200)
        exhibits = response.json()
        self.assertEqual(len(exhibits), len({exhibit['id'] for exhibit in exhibits}))
        self.assertEqual([exhibit['year'] for exhibit in exhibits], sorted(exhibit['year'] for exhibit in exhibits))

    def test_every_investigation_branch_can_finish(self):
        start = self.client.get('/api/investigation/').json()
        self.assertEqual(start['id'], 'signalement')
        self.assertEqual(len(start['evidence']), 3)
        branches = []
        for choice in start['choices']:
            self.assertNotIn('feedback', choice)
            self.assertTrue(choice['preview'])
            response = self.client.post('/api/investigation/resolve/', {'stage': start['id'], 'choice': choice['id']}, content_type='application/json')
            self.assertEqual(response.status_code, 200)
            branch = response.json()['next']
            branches.append(branch['id'])
            for ending in branch['choices']:
                response = self.client.post('/api/investigation/resolve/', {'stage': branch['id'], 'choice': ending['id']}, content_type='application/json')
                self.assertEqual(response.status_code, 200)
                self.assertIsNone(response.json()['next'])
                self.assertTrue(response.json()['feedback'])
                self.assertTrue(response.json()['outcome'])
        self.assertCountEqual(branches, ['verification', 'correction'])

    def test_choice_from_other_stage_is_rejected(self):
        response = self.client.post('/api/investigation/resolve/', {'stage': 'signalement', 'choice': 'historique'}, content_type='application/json')
        self.assertEqual(response.status_code, 400)


class ResolveWithSessionTests(TestCase):
    """The museum client posts choices without a CSRF token, signed in or not."""

    decision = {'stage': 'signalement', 'choice': 'observation'}

    def resolve(self, client):
        return client.post('/api/investigation/resolve/', self.decision, content_type='application/json')

    def test_guest_can_resolve_without_csrf_token(self):
        response = self.resolve(Client(enforce_csrf_checks=True))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['next']['id'], 'verification')

    def test_signed_in_visitor_can_resolve_without_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(get_user_model().objects.create_user('visiteur', password='Horizon-2046-test'))
        response = self.resolve(client)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['next']['id'], 'verification')

    def test_account_writes_still_require_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(get_user_model().objects.create_user('visiteur', password='Horizon-2046-test'))
        response = client.put('/api/account/progress/', {'progress': {}}, content_type='application/json')
        self.assertEqual(response.status_code, 403)

