#!/usr/bin/env python3
"""Prepare D1's exact §11.0 checklist; --apply creates missing GitHub resources.

Optional --assignees A=user1,B=user2,C=user3,D=user4. Existing issue content is preserved; supplied assignees are added idempotently.
"""
import argparse
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--apply', action='store_true')
parser.add_argument('--repo', default='cukco/agentpay')
parser.add_argument('--assignees', default='')
args = parser.parse_args()
assignees = dict(item.split('=', 1) for item in args.assignees.split(',') if item)

def gh(*parts, body=None):
    cmd = ['gh', *parts]
    if body is not None:
        cmd += ['--input', '-']
    result = subprocess.run(cmd, input=json.dumps(body) if body is not None else None,
                            text=True, capture_output=True, check=True)
    return json.loads(result.stdout) if result.stdout.strip() else None

section = (ROOT / 'AgentPay_SystemDesign.md').read_text().split('### 11.0 ', 1)[1].split('### 11.1 ', 1)[0]
rows = []
offchain = False
for line in section.splitlines():
    if line.startswith('**Off-chain'):
        offchain = True
    if not line.startswith('| ') or line.startswith('| #'):
        continue
    key, design, test = [part.strip() for part in line.strip('|').split('|')]
    owner = 'A' if not offchain else ('D' if key == 'V13' else 'C' if key in ['V1 (3)', 'S5', 'V-TOOL', 'V-TEMP', 'V-BLIND'] else 'B')
    plan = {'A': 'A_Contract.md', 'B': 'B_Backend.md', 'C': 'C_SDK.md', 'D': 'D_Product.md'}[owner]
    content = (ROOT / 'KeHoach' / plan).read_text()
    matching = [line for line in content.splitlines() if line.startswith('- [') and any(k.strip() in line for k in key.split(','))]
    title = f'[{key}] ' + ('Contract' if not offchain else 'Off-chain') + f' — {design}'
    body = f'Phụ trách: **{owner}**\n\nCơ chế: `AgentPay_SystemDesign.md` {design}.\n\nTest bắt buộc (§11.0):\n\n- [ ] {test}\n\nNguồn: `KeHoach/{plan}`\n'
    if matching:
        body += '\nCác mục tương ứng trong kế hoạch của người phụ trách:\n\n' + '\n'.join(matching) + '\n'
    rows.append(dict(title=title, body=body, labels=[owner, 'security', 'e2e' if offchain else 'contract'], milestone='M4' if offchain else 'M2'))
rows.extend([
    dict(title='Standup log', body='Phụ trách: A\n\nMỗi mốc H6, H12, H18, H24, H30, H36, H42, H48, H54, H60, H66 ghi: đã xong / đang làm / phụ thuộc.', labels=['A'], milestone='M6'),
    dict(title='Demo checklist', body='Phụ trách: D\n\n- [ ] E2E Anvil 10/10\n- [ ] E2E Fuji 3 lần liên tiếp\n- [ ] Ví đủ AVAX + USDC; luật người mua đã đặt\n- [ ] Kịch bản 8 màn; dashboard và explorer mở sẵn\n- [ ] Video ≤ 3 phút, phụ đề Việt + Anh\n- [ ] Slide và PDF\n- [ ] Link repo, video, slide, mô tả và xác nhận nộp', labels=['D', 'demo'], milestone='M6'),
])
out = ROOT / 'KeHoach' / 'D_Checklist.json'
out.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n')
print(f'Prepared {len(rows)} issues: {out.relative_to(ROOT)}')
if args.apply:
    base = f'repos/{args.repo}'
    labels = {x['name'] for x in gh('api', f'{base}/labels?per_page=100')}
    for label in ['A', 'B', 'C', 'D', 'contract', 'security', 'e2e', 'demo', 'bug']:
        if label not in labels:
            gh('api', f'{base}/labels', body={'name': label, 'color': 'b60205' if label == 'security' else '0366d6'})
    milestones = {x['title']: x['number'] for x in gh('api', f'{base}/milestones?state=all&per_page=100')}
    for n in range(1, 7):
        name = f'M{n}'
        if name not in milestones:
            milestones[name] = gh('api', f'{base}/milestones', body={'title': name})['number']
    existing = gh('issue', 'list', '--repo', args.repo, '--state', 'all', '--limit', '1000', '--json', 'title,url,number,assignees')
    urls = {x['title']: x['url'] for x in existing}
    by_title = {x['title']: x for x in existing}
    for row in rows:
        owner = row['labels'][0]
        old = by_title.get(row['title'])
        if old and owner in assignees and assignees[owner].lower() not in {a['login'].lower() for a in old['assignees']}:
            updated = gh('api', f"{base}/issues/{old['number']}/assignees", body={'assignees': [assignees[owner]]})
            if assignees[owner].lower() not in {a['login'].lower() for a in updated['assignees']}:
                raise RuntimeError(f"Assignee was not added to issue {old['number']}")
        if row['title'] not in urls:
            payload = {**row, 'milestone': milestones[row['milestone']]}
            owner = row['labels'][0]
            if owner in assignees:
                payload['assignees'] = [assignees[owner]]
            created = gh('api', f'{base}/issues', body=payload)
            urls[row['title']] = created['html_url']
        print(urls[row['title']])
    (ROOT / 'KeHoach' / 'D_Issues.md').write_text('# D1 — GitHub checklist\n\n' + '\n'.join(f"- [{row['title']}]({urls[row['title']]})" for row in rows) + '\n')
