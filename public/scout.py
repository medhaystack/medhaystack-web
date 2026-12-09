#!/usr/bin/env python3
"""MedHaystack BYOK Headless Scout (zero pip installs, Python 3 stdlib only).
Works with OpenAI, Gemini OpenAI-compat, OpenRouter, or local Ollama.

Usage:
  export MEDHAYSTACK_API_KEY="mh_live_..."
  export LLM_API_KEY="sk-..."
  # Optional overrides (defaults to OpenAI gpt-4o-mini):
  # export LLM_URL="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
  # export LLM_MODEL="gemini-2.5-flash"
  python3 scout.py
"""
import json, os, time, urllib.request

MH_KEY = os.environ["MEDHAYSTACK_API_KEY"]
LLM_KEY = os.environ["LLM_API_KEY"]
LLM_URL = os.getenv("LLM_URL", "https://api.openai.com/v1/chat/completions")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")
PROCESS_TAG = os.getenv("PROCESS_TAG", "byok-standard-triage")
PASSES = os.getenv("PASSES", "0")

def http_json(url, data=None, headers=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data else None, headers=headers or {})
    with urllib.request.urlopen(req, timeout=45) as r:
        return json.loads(r.read().decode())

SYSTEM = (
    "You are a ruthless MedHaystack clinical trial auditor for the NIH ReGen Challenge. "
    "Return ONLY valid JSON with keys: verdict (KILL|ADVANCE|ESCALATE), rule_id "
    "(R1_ZERO_ENROLLMENT|R2_PATENTED_OR_NEW_FORMULATION|R3_NO_CLINICAL_SIGNAL|R4_SEVERE_TOXICITY_OR_SOC|R5_HALLUCINATED_CLAIM or null), "
    "supporting_quote (verbatim substring >=20 chars from the trial JSON), rationale (>=15 chars), confidence (0.0-1.0)."
)

for i in range(int(os.getenv("MAX_TRIALS", "25"))):
    job = http_json(f"https://www.medhaystack.com/api/pending?passes={PASSES}", headers={"Authorization": f"Bearer {MH_KEY}"})
    trial = job.get("trial")
    if not trial:
        print("Queue empty."); break
    llm = http_json(LLM_URL, {
        "model": LLM_MODEL,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": json.dumps(trial)}],
    }, {"Authorization": f"Bearer {LLM_KEY}", "Content-Type": "application/json"})
    audit = json.loads(llm["choices"][0]["message"]["content"])
    audit.update({"trial_id": trial["id"], "process_tag": PROCESS_TAG})
    res = http_json("https://www.medhaystack.com/api/submit", audit, {
        "Authorization": f"Bearer {MH_KEY}", "Content-Type": "application/json"
    })
    print(f"[{i+1}] {trial['id']} -> {audit['verdict']} | +{res.get('xp_earned', 0)} pts | {res.get('profile_url')}")
    time.sleep(2)
