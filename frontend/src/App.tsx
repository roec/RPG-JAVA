import { FormEvent, useState } from 'react';
import { GenerateResponse } from './types/showcase';

const defaultRpg = `C     *ENTRY        PLIST
C                   PARM                    CUSTID
C     CUSTID        CHAIN     CUSTPF                 90
C                   IF        *IN90 = *ON
C                   EXSR      NOTFOUND
C                   ENDIF
C     CUSTID        SETLL     CARDSPF
C                   READE     CUSTID    CARDSPF       91
C                   DOW       *IN91 = *OFF
C                   EXSR      BUILD_CARD
C                   READE     CUSTID    CARDSPF       91
C                   ENDDO`;

export default function App() {
  const [programName, setProgramName] = useState('INQCUST01');
  const [rpgSource, setRpgSource] = useState(defaultRpg);
  const [businessRules, setBusinessRules] = useState('CARD_STATUS_MAP: A=ACTIVE, B=BLOCKED; mask card no');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/showcase/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          programName,
          rpgSource,
          ddsSources: [
            { name: 'CUSTPF.dspf', content: 'A          R CUSTR\\nA            CUSTID 10A' },
            { name: 'CARDSPF.dspf', content: 'A          R CARDR\\nA            CARDNO 16A' }
          ],
          businessRules
        })
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = (await response.json()) as GenerateResponse;
      setResult(data);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : String(submitError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container">
      <header>
        <h1>RAG + Agentic AI Showcase</h1>
        <p>RPG → Spring Boot + JPA + REST API（带 Trace 可审计链路）</p>
      </header>

      <form className="card" onSubmit={onSubmit}>
        <h2>1) 输入资产</h2>
        <label>
          Program name
          <input value={programName} onChange={(e) => setProgramName(e.target.value)} />
        </label>
        <label>
          RPG source
          <textarea rows={10} value={rpgSource} onChange={(e) => setRpgSource(e.target.value)} />
        </label>
        <label>
          业务规则（可选）
          <textarea rows={3} value={businessRules} onChange={(e) => setBusinessRules(e.target.value)} />
        </label>
        <button disabled={loading}>{loading ? 'Generating...' : 'Generate Showcase'}</button>
      </form>

      {error && <p className="error">{error}</p>}

      {result && (
        <section className="results">
          <article className="card">
            <h2>2) SourceGraph</h2>
            <p>Trace ID: {result.traceId}</p>
            <pre>{JSON.stringify(result.sourceGraph, null, 2)}</pre>
          </article>

          <article className="card">
            <h2>3) RAG 命中规则</h2>
            <ul>
              {result.retrievalHits.map((hit) => (
                <li key={hit.id}>
                  <strong>{hit.title}</strong> <code>{hit.evidence}</code>
                </li>
              ))}
            </ul>
          </article>

          <article className="card">
            <h2>4) 迁移计划 + IR</h2>
            <pre>{result.plan}</pre>
            <pre>{JSON.stringify(result.ir, null, 2)}</pre>
          </article>

          <article className="card">
            <h2>5) 生成代码片段</h2>
            <pre>{result.generatedCode}</pre>
          </article>

          <article className="card">
            <h2>6) 对账结果</h2>
            <pre>{JSON.stringify(result.verification, null, 2)}</pre>
          </article>
        </section>
      )}
    </main>
  );
}
