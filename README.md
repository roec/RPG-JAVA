# RPG → Spring Boot + JPA + REST API Showcase

这是一个可演示的 **RAG + Agentic AI** showcase，前端使用 **React + TypeScript**，后端使用 **Node.js + TypeScript**，并支持调用 **DeepSeek** 作为 LLM。

## 能展示什么

- 输入：RPG 源码 + DDS/字段定义 + 业务规则
- 过程：Ingestor → Retriever → Planner → IR Builder → CodeGen → Verifier
- 输出：SourceGraph、规则命中、迁移计划、IR、生成代码片段、对账结果
- 审计：每次生成会返回 `traceId`，并在代码中附带 `@source` 注释

## 目录结构

- `frontend/`：React + TypeScript 界面（5-step demo）
- `backend/`：API 服务，封装 DeepSeek 调用与 showcase 生成逻辑
- `data/sample/`：演示输入包（RPG、DDS、状态映射）

## 快速启动

```bash
npm install
cp backend/.env.example backend/.env
# 编辑 backend/.env，填入 DEEPSEEK_API_KEY
npm run dev -w backend
npm run dev -w frontend
```

打开：`http://localhost:5173`

## 关键 API

- `GET /api/health`：检查后端和模型配置
- `POST /api/deepseek/chat`：直接调用 DeepSeek 聊天补全
- `POST /api/showcase/generate`：执行演示流水线并返回 IR/代码/对账结果

## 请求示例

```json
{
  "programName": "INQCUST01",
  "rpgSource": "...",
  "ddsSources": [
    {"name": "CUSTPF.dspf", "content": "..."},
    {"name": "CARDSPF.dspf", "content": "..."}
  ],
  "businessRules": "CARD_STATUS_MAP: A=ACTIVE"
}
```

## 说明

- 若未配置 `DEEPSEEK_API_KEY`，系统会回退到内置模板结果，保证 Demo 可跑。
- 若配置了 DeepSeek，`/api/showcase/generate` 会让模型参与“计划 + 代码片段”生成。
