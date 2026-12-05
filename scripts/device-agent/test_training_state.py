import datetime
import json
import os
import tempfile
import unittest
from pathlib import Path
from test_agent import agent

class TrainingStateTests(unittest.TestCase):
    now = datetime.datetime(2026, 10, 17, 12).timestamp()
    line = "[2026-10-17 11:59:00.000] Successfully completed request to /miner/heartbeat; response: {'phase': 'training', 'status': 'idle'}"

    def test_only_allowlisted_successful_current_worker_evidence(self):
        result = agent.parse_training_state(self.line, self.now, self.now-120)
        self.assertEqual(result['status'], 'idle')
        self.assertEqual(set(result), {'phase', 'status', 'observedAt'})
        for line, now, started in [
            (self.line.replace('Successfully completed', 'Error completing'), self.now, self.now-120),
            (self.line.replace('/miner/heartbeat', '/miner/heartbeat_bad'), self.now, self.now-120),
            (self.line.replace('idle', 'unrecognized'), self.now, self.now-120),
            (self.line, self.now+301, self.now-120),
            (self.line, self.now-61, self.now-120),
            (self.line, self.now, self.now-30),
        ]:
            self.assertIsNone(agent.parse_training_state(line, now, started))

    def test_later_unknown_clears_earlier_and_file_order_cannot_restore_it(self):
        later = self.line.replace('11:59:00', '11:59:30').replace("'idle'", "'future_status'")
        self.assertIsNone(agent.parse_training_state(later+'\n'+self.line, self.now, self.now-120))
        truncated = self.line.replace("'idle'}", "'id")
        self.assertIsNone(agent.parse_training_state(truncated, self.now, self.now-120))

    def test_phase_and_status_are_independent_and_no_secrets_leave_parser(self):
        line=self.line.replace('training', 'weights_uploading').replace('idle', 'initializing')
        self.assertEqual(agent.parse_training_state(line, self.now, self.now-120)['status'], 'initializing')
        value=agent.parse_training_state(self.line[:-1]+", 'secret': 'private'}", self.now, self.now-120)
        self.assertNotIn('secret', str(value))
        self.assertEqual(agent.local_training_status([]), (None,None))


class IotaTrainingDayTests(unittest.TestCase):
    midnight = datetime.datetime(2026, 12, 4, 16, tzinfo=datetime.timezone.utc).timestamp()

    def timer(self, name, kind, at):
        event = {'id': 'local-only', 'name': name, 'type': kind, 'time': at, 'duration': 0.4}
        return '[info] DEBUG | miner.utils.timer_logger - Timer Logger: ' + json.dumps(event) + '\n'

    def test_only_completed_compute_and_retains_evidence_across_rotation_and_midnight(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            log = root/'2026-12-04-cli.log'
            log.write_text(self.timer('forward', 'end', self.midnight-1)
                           + self.timer('forward', 'start', self.midnight+1)
                           + self.timer('initializing', 'end', self.midnight+2))
            stamp = (self.midnight+30, self.midnight+30)
            os.utime(log, stamp)
            day = agent.IotaTrainingDay(root)
            self.assertIsNone(day.collect(self.midnight+10))
            event = self.timer('forward', 'end', self.midnight+12)
            with log.open('a') as stream:
                stream.write(event[:-1])
            os.utime(log, stamp)
            self.assertIsNone(day.collect(self.midnight+15))
            with log.open('a') as stream:
                stream.write('\n')
            os.utime(log, stamp)
            self.assertEqual(day.collect(self.midnight+20), {
                'firstAt': '2026-12-04T16:00:12.000+00:00', 'lastAt': '2026-12-04T16:00:12.000+00:00',
            })
            rotated = log.rename(root/'2026-12-04-cli.old.log')
            log.write_text(self.timer('backward', 'end', self.midnight+24))
            os.utime(log, stamp)
            self.assertEqual(day.collect(self.midnight+23)['lastAt'], '2026-12-04T16:00:12.000+00:00')
            expected = {'firstAt': '2026-12-04T16:00:12.000+00:00', 'lastAt': '2026-12-04T16:00:24.000+00:00'}
            self.assertEqual(day.collect(self.midnight+30), expected)
            log.unlink()
            rotated.unlink()
            restarted = agent.IotaTrainingDay(root, json.loads(json.dumps(day.completed)))
            self.assertEqual(restarted.collect(self.midnight+60), expected)
            self.assertIsNone(restarted.collect(self.midnight+86400))
