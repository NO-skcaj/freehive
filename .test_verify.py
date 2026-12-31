from pathlib import Path
import re

a = Path('.agents/skills/freehive/references/reference.md').read_text(encoding='utf-8').lower()
b = Path('.agents/skills/freehive/SKILL.md').read_text(encoding='utf-8').lower()

required_strings = [
    'review_feedback',
    'review_restarts',
    'any task in the plan tree',
    'dependents',
    'post /api/projects/<name>/tasks/<task>/review',
    'get /api/projects/<name>/reviews',
    'restarts'
]

missing_strings = [s for s in required_strings if s not in a]

if missing_strings:
    print(f'Missing strings in reference.md: {missing_strings}')
else:
    assert 'review' in b and 'restart' in b and 'feedback' in b
    print('TEST PASSED')