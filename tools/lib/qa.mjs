// 기능 : QA.md 읽기 — check.mjs(항목 수) · notify.mjs(후기 이슈 체크리스트)가 같이 쓴다
export function qaTests(text)
{
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((line) => /^## 테스트/.test(line));
    if (start < 0)
    {
        return [];
    }
    const end = lines.findIndex((line, i) => i > start && /^## /.test(line));
    return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => /^\s*- \[ \] \S/.test(line)).map((line) => line.trim());
}
