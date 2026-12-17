"""Step 1: see a tool the way the model sees it. No LLM, no server, no key."""

import json

from tools import compare_metric

print("NAME:       ", compare_metric.name)
print("DESCRIPTION:", compare_metric.description)
print("ARGUMENTS:  ", json.dumps(compare_metric.args, indent=2))
