import json
import os
import subprocess
import unittest

import test_2026_12_18_deploy as existing

ROOT = existing.ROOT


class ObservabilityTest(unittest.TestCase):
    def test_dev_compose_has_internal_ai_and_scrape_alias(self):
        env = dict(os.environ, COMPOSE_PROFILES='ai-local,monitoring')
        env.update(dict.fromkeys(('POSTGRES_PASSWORD', 'JWT_SECRET', 'VNPAY_TMN_CODE',
                                  'VNPAY_HASH_SECRET', 'VNPAY_PAY_URL', 'VNPAY_RETURN_URL',
                                  'PAYMENT_RESULT_URL', 'GRAFANA_ADMIN_PASSWORD'), 'validation-only'))
        result = subprocess.run(['docker', 'compose', '-f', str(ROOT / 'compose.yaml'),
                                 '--env-file', '/dev/null', 'config', '--format', 'json'],
                                env=env, capture_output=True, text=True, check=True)
        services = json.loads(result.stdout)['services']
        self.assertFalse(services['assistant-gpu'].get('ports'))
        self.assertFalse(services['gpu-exporter'].get('ports'))
        self.assertIn('assistant', services['assistant-gpu']['networks']['monitoring']['aliases'])

    def test_profiles_keep_metrics_internal_and_monitoring_loopback(self):
        for profiles in ('', 'ai-local', 'monitoring', 'ai-local,monitoring'):
            with self.subTest(profiles=profiles), unittest.mock.patch.dict(os.environ, {'GRAFANA_ADMIN_PASSWORD': 'validation-only'}):
                config = existing.ComposeTest().config(profiles=profiles, env_file=ROOT / '.env.prod.example')
                services = config['services']
                self.assertEqual('prometheus' in services, 'monitoring' in profiles)
                self.assertEqual('gpu-exporter' in services, 'ai-local' in profiles)
                for name in ('assistant', 'gpu-exporter'):
                    if name in services:
                        self.assertFalse(services[name].get('ports'))
                        self.assertEqual(set(services[name]['networks']), {'application'})
                for name in ('prometheus', 'grafana'):
                    if name in services:
                        for port in services[name].get('ports', []):
                            self.assertEqual(port['host_ip'], '127.0.0.1')
                if 'grafana' in services:
                    env = services['grafana']['environment']
                    self.assertEqual(env['GF_AUTH_ANONYMOUS_ENABLED'], 'false')
                    self.assertEqual(env['GF_USERS_ALLOW_SIGN_UP'], 'false')
                    self.assertIn('GF_SECURITY_ADMIN_PASSWORD__FILE', env)
                if 'prometheus' in services:
                    self.assertEqual(config['secrets']['assistant_metrics_token']['file'], '/opt/cinezo/secrets/assistant-metrics-token')

    def test_provisioning_and_funnel_contract(self):
        config = (ROOT / 'monitoring/prometheus.yml').read_text()
        self.assertIn('backend:8081', config)
        self.assertIn('assistant:8000', config)
        self.assertIn('credentials_file: /run/secrets/assistant_metrics_token', config)
        self.assertNotIn('credentials:', config)
        dashboard = json.loads((ROOT / 'monitoring/grafana/dashboards/assistant.json').read_text())
        self.assertEqual(dashboard['title'], 'Cinezo Zobot')
        queries = ' '.join(t['expr'] for p in dashboard['panels'] for t in p['targets'])
        for name in ('guard_triggered_total', 'tool_calls_total', 'model_parse_failures_total', 'model_load_seconds', 'nvidia_smi_memory_used_bytes', 'http_server_requests_seconds_bucket', 'status="429"'):
            self.assertIn(name, queries)
        ingress = (ROOT / 'deploy/2026-12-18-tailscale-serve.json').read_text()
        for forbidden in ('assistant:', 'prometheus:', 'grafana:', 'gpu-exporter:'):
            self.assertNotIn(forbidden, ingress)

    def test_bootstrap_scripts_copy_monitoring_configuration(self):
        for name in ('2026-12-18-bootstrap-oracle.sh', '2026-12-20-bootstrap-home.sh'):
            path = ROOT / 'deploy' / name
            subprocess.run(['bash', '-n', str(path)], check=True)
            self.assertIn('$source_root/monitoring/.', path.read_text())
