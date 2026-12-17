"""Step 2: play the model's part and call the tools yourself. No LLM, no key.

Start the API first, in another terminal:  uv run mock_api.py
"""

from tools import compare_metric, list_alerts

print("1. What is wrong?")
print(list_alerts.invoke({}))

print("\n2. Who is affected?")
for segment in ["all", "mobile_safari", "mobile_chrome", "desktop"]:
    print(compare_metric.invoke({"metric": "error_rate", "segment": segment}))

print("\n3. What does a mistake look like?")
print(compare_metric.invoke({"metric": "errors"}))
