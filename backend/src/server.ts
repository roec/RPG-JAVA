import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const port = Number(process.env.PORT ?? 8787);
const deepseekApiKey = process.env.DEEPSEEK_API_KEY;
const deepseekBaseUrl = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com';
const deepseekModel = process.env.DEEPSEEK_MODEL ?? 'deepseek-chat';

const generateSchema = z.object({
  programName: z.string().default('INQCUST01'),
  rpgSource: z.string().min(1),
  ddsSources: z.array(z.object({ name: z.string(), content: z.string() })).default([]),
  businessRules: z.string().optional()
});

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', model: deepseekModel, deepseekConfigured: Boolean(deepseekApiKey) });
});

app.post('/api/deepseek/chat', async (req, res) => {
  try {
    const prompt = z.string().min(1).parse(req.body?.prompt);

    if (!deepseekApiKey) {
      return res.status(400).json({
        error: 'DEEPSEEK_API_KEY is missing. Configure backend/.env before using chat endpoint.'
      });
    }

    const response = await fetch(`${deepseekBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deepseekApiKey}`
      },
      body: JSON.stringify({
        model: deepseekModel,
        messages: [
          {
            role: 'system',
            content:
              'You are a migration architect that converts RPG logic to Spring Boot + JPA + REST, with strict traceability.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(response.status).json({ error: text });
    }

    const data = await response.json();
    const message = data.choices?.[0]?.message?.content ?? '';
    res.json({ message, raw: data });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

app.post('/api/showcase/generate', async (req, res) => {
  try {
    const payload = generateSchema.parse(req.body);
    const ddsSummary = payload.ddsSources.map((item) => `- ${item.name}`).join('\n') || '- CUSTPF\n- CARDSPF';

    const traceId = `trace-${Date.now()}`;
    const baseIr = {
      traceId,
      program: payload.programName,
      inputs: [{ name: 'custId', type: 'string' }],
      files: [
        { name: 'CUSTPF', kind: 'PF', keys: ['CUSTID'] },
        { name: 'CARDSPF', kind: 'PF', keys: ['CUSTID', 'CARDNO'] }
      ],
      logic: [
        {
          rpgSpan: { member: payload.programName, from: 120, to: 168 },
          action: 'GET_ONE',
          source: 'CHAIN CUSTID CUSTPF',
          target: 'CustomerRepository.findById(custId)'
        },
        {
          rpgSpan: { member: payload.programName, from: 170, to: 240 },
          action: 'GET_MANY',
          source: 'SETLL/READE CARDSPF by CUSTID',
          target: 'CardRepository.findByCustId(custId)'
        },
        {
          rpgSpan: { member: payload.programName, from: 242, to: 300 },
          action: 'MAP',
          rules: ['CARD_STATUS_MAP', 'MASK_CARDNO'],
          target: 'CustomerAssembler.toDto(...)'
        }
      ],
      api: {
        method: 'GET',
        path: '/customers/{custId}',
        response: 'CustomerProfileDto'
      },
      risks: [
        {
          type: 'UNKNOWN_RULE',
          note: 'Indicator 90 handling not fully specified',
          rpgSpan: { from: 155, to: 160 }
        }
      ]
    };

    let plan = `1) Parse RPG source and extract I/O opcodes\n2) Build DataCatalog from DDS (${ddsSummary})\n3) Map CHAIN/SETLL/READE to Repository methods\n4) Generate IR, Spring layers, tests, and trace report`;
    let generatedCode = `// @source ${payload.programName}:170-240\npublic interface CardRepository extends JpaRepository<CardEntity, String> {\n    List<CardEntity> findByCustId(String custId);\n}`;

    if (deepseekApiKey) {
      const aiPrompt = `Given this RPG migration request, produce:\nA) concise migration plan\nB) Java repository snippet\n\nProgram: ${payload.programName}\nBusiness rules: ${payload.businessRules ?? 'N/A'}\nRPG source:\n${payload.rpgSource.slice(0, 6000)}\n`;

      const response = await fetch(`${deepseekBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${deepseekApiKey}`
        },
        body: JSON.stringify({
          model: deepseekModel,
          messages: [
            { role: 'system', content: 'Return JSON with keys plan and codeSnippet.' },
            { role: 'user', content: aiPrompt }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1
        })
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          try {
            const parsed = JSON.parse(content);
            plan = parsed.plan ?? plan;
            generatedCode = parsed.codeSnippet ?? generatedCode;
          } catch {
            // keep defaults
          }
        }
      }
    }

    res.json({
      traceId,
      sourceGraph: {
        program: payload.programName,
        files: ['CUSTPF', 'CARDSPF'],
        subroutines: ['INIT', 'LOAD_CUST', 'LOAD_CARDS', 'ASSEMBLE_OUTPUT']
      },
      retrievalHits: [
        { id: 'rule-001', title: 'CARD_STATUS_MAP', evidence: 'status_map.yaml#L1-L7' },
        { id: 'rule-014', title: 'API Error Envelope', evidence: 'api_guideline.md#L22-L41' },
        { id: 'rule-020', title: 'Mask PAN Strategy', evidence: 'security_rules.md#L11-L18' }
      ],
      plan,
      ir: baseIr,
      generatedCode,
      verification: {
        oldOutputHash: 'legacy-9f8ab2',
        newOutputHash: 'spring-9f8ab2',
        diff: []
      }
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

app.listen(port, () => {
  console.log(`Showcase backend listening on http://localhost:${port}`);
});
