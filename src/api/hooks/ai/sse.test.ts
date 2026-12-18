import { describe, expect, it } from 'vitest';

import { parseAiStreamBlock } from './sse';
import { AI_STREAM_EVENT } from './types';

describe('CRM 智能助手 SSE 事件解析', () => {
  it('解析 delta 事件的 itemId 与文本', () => {
    // assert: delta 事件按 event: + data: 解析出 itemId/text，与旧 ai-chat.js consume 一致
    expect(parseAiStreamBlock('event: delta\ndata: {"itemId":"a1","text":"你好"}')).toEqual({
      event: AI_STREAM_EVENT.DELTA,
      data: { itemId: 'a1', text: '你好' },
    });
  });

  it('data 多行用换行拼接后再解析', () => {
    // assert: 多行 data: 拼接后仍是合法 JSON（网关用 JSON.stringify 保证单行，此处守解析口径）
    expect(
      parseAiStreamBlock('event: status\ndata: {\ndata: "message":"正在查询"\ndata: }'),
    ).toEqual({ event: AI_STREAM_EVENT.STATUS, data: { message: '正在查询' } });
  });

  it('心跳注释与未知事件返回 null', () => {
    // assert: ': heartbeat' 心跳块不产生事件，避免污染对话记录
    expect(parseAiStreamBlock(': heartbeat')).toBeNull();
    // assert: 未知事件（如网关扩展事件）忽略而不是抛错
    expect(parseAiStreamBlock('event: mcp_tool_started\ndata: {"tool":"x"}')).toBeNull();
  });

  it('done 与 error 事件保留 status/message 字段', () => {
    // assert: done.status 决定完成/中断/失败状态文案
    expect(parseAiStreamBlock('event: done\ndata: {"status":"interrupted"}')).toEqual({
      event: AI_STREAM_EVENT.DONE,
      data: { status: 'interrupted' },
    });
    // assert: error 事件 message 渲染为错误气泡纯文本
    expect(parseAiStreamBlock('event: error\ndata: {"message":"网关不可用"}')).toEqual({
      event: AI_STREAM_EVENT.ERROR,
      data: { message: '网关不可用' },
    });
  });

  it('非法 JSON 与无 data 块返回 null', () => {
    // assert: 损坏的块被忽略，不让单次流解析失败中断整轮对话
    expect(parseAiStreamBlock('event: delta\ndata: {bad json')).toBeNull();
    expect(parseAiStreamBlock('event: delta')).toBeNull();
  });

  it('字段类型不符的事件被丢弃（外部网关数据边界）', () => {
    // assert: delta 的 text 非字符串时丢弃，避免污染 Map<string, string> 的聚合
    expect(parseAiStreamBlock('event: delta\ndata: {"text":123}')).toBeNull();
    // assert: status/error 的 message 非字符串时丢弃
    expect(parseAiStreamBlock('event: status\ndata: {"message":{}}')).toBeNull();
    // assert: done 的 status 非字符串时丢弃
    expect(parseAiStreamBlock('event: done\ndata: {"status":1}')).toBeNull();
    // assert: 数组/标量等非对象 data 一律丢弃
    expect(parseAiStreamBlock('event: delta\ndata: [1,2]')).toBeNull();
    expect(parseAiStreamBlock('event: delta\ndata: "plain"')).toBeNull();
  });

  it('缺 itemId 的文本事件归一为 answer 键（旧页口径）', () => {
    // assert: itemId 非字符串时省略该字段，页面回退到 answer 聚合键
    expect(parseAiStreamBlock('event: delta\ndata: {"itemId":9,"text":"hi"}')).toEqual({
      event: AI_STREAM_EVENT.DELTA,
      data: { text: 'hi' },
    });
  });
});
