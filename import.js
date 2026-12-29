/* Offline import. No network access, no DOM writes. The caller renders fields as plain text. */
(function (host) {
  'use strict';
  function fail(message) { throw new Error(message); }
  function id(value, field) {
    if (Number.isSafeInteger(value)) value = String(value);
    if (typeof value !== 'string' || !value.trim() || value.length > 256 || /[\x00-\x1f\x7f]/.test(value))
      fail(field + ' 无效。请使用字符串形式的账号或标识。');
    return value.trim();
  }
  const label = v => typeof v === 'string' ? v.trim() : '';
  const object = v => !!v && typeof v === 'object' && !Array.isArray(v);

  // Unzoned exports are local wall time in China. Avoid implicit browser time zones.
  function timestamp(value, where) {
    let ms;
    const invalid = () => fail(where + '时间无效，请用 YYYY-MM-DD HH:mm:ss 或 ISO 时间。');
    const raw = String(value ?? '').trim();
    if (/^(?:\d{10}|\d{13})$/.test(raw)) {
      ms = Number(raw) * (raw.length === 10 ? 1000 : 1);
    } else {
      const m = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?[T\s]+(?:(上午|下午)\s*)?(\d{1,2})[:：](\d{2})(?:[:：](\d{2})(?:\.(\d{1,9}))?)?\s*(Z|[+-]\d\d:?\d\d)?$/i.exec(raw);
      if (!m) invalid();
      const [, y, month, day, half, hour, minute, sec = '00', frac = '', zone = '+08:00'] = m;
      if (+y < 1900 || !+month || +month > 12 || !+day || +day > new Date(Date.UTC(+y, +month, 0)).getUTCDate() ||
          +hour > 23 || +minute > 59 || +sec > 59 || (half && (!+hour || +hour > 12))) invalid();
      const h = half ? (+hour % 12) + (half === '下午' ? 12 : 0) : +hour;
      const z = zone.replace(':', '');
      const offset = z.length === 1 ? 0 : (Number(z.slice(1, 3)) * 60 + Number(z.slice(3))) * (z[0] === '-' ? -1 : 1);
      if (Math.abs(offset) > 14 * 60 || Number(z.slice(3)) > 59) invalid();
      ms = Date.UTC(+y, +month - 1, +day, h, +minute, +sec, +frac.padEnd(3, '0').slice(0, 3)) - offset * 60000;
    }
    const iso = new Date(ms + 8 * 3600000).toISOString();
    if (iso.length !== 24) invalid();
    return iso;
  }

  function parseJSON(source) {
    let data;
    try { data = JSON.parse(source); }
    catch {
      if (source[0] === '[') fail('JSON 数组格式不正确，请检查逗号、引号和括号。');
      data = [];
      const lines = source.split('\n');
      for (let n = 0; n < lines.length; n++) {
        if (!lines[n].trim()) continue;
        try { data.push(JSON.parse(lines[n])); }
        catch { fail('第 ' + (n + 1) + ' 行不能解析，请提供完整 JSON 或每行一条消息的 JSONL。'); }
      }
    }
    if (Array.isArray(data)) return {messages:data};
    if (!object(data)) fail('无法识别消息结构。');
    return 'messages' in data ? data : {messages:[data]};
  }

  function identity(raw) {
    const s = raw.trim();
    const m = /^(.*?)[（(<＜]([0-9]+|[^()<>（）\s]+@[^()<>（）\s]+)[）)>＞]$/.exec(s);
    return m ? {id:m[2], name:m[1].trim() || m[2]} : {id:s, name:s};
  }

  function parseQQ(source, owner) {
    const messages = [], sessions = [];
    const dateTime = /^(\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?\s+(?:(?:上午|下午)\s*)?\d{1,2}[:：]\d{2}(?:[:：]\d{2})?)\s+(.+)$/;
    let groupHint = '', session, current, skipped = 0;
    const finish = () => {
      if (!current) return;
      while (current.body.length && !current.body.at(-1).trim()) current.body.pop();
      const text = current.body.join('\n');
      if (text.trim()) {
        const sender = current.person.id === '我' ? owner : current.person.id;
        session.senders.add(sender);
        const row = {sender, sender_name:current.person.name, text, time:current.time};
        session.rows.push(row);
        messages.push(row);
      } else skipped++;
      current = null;
    };
    function begin(name) {
      session = {title:identity(name), hint:groupHint, senders:new Set(), rows:[]};
      sessions.push(session);
    }
    const lines = source.split('\n');
    for (let n = 0; n < lines.length; n++) {
      const line = lines[n], trimmed = line.trim();
      const header = /^(消息分组|消息对象|聊天对象|聊天分组|会话对象)\s*[:：]\s*(.+)$/.exec(trimmed);
      if (header) {
        finish();
        if (header[1].endsWith('分组')) {
          groupHint = /群|讨论组|多人聊天/.test(header[2]) ? 'group' : 'private';
          session = null;
        } else begin(header[2]);
        continue;
      }
      const m = dateTime.exec(trimmed);
      if (m) {
        finish();
        if (!session) begin('');
        current = {time:m[1], person:identity(m[2]), body:[]};
        continue;
      }
      if (/^={6,}$/.test(trimmed) && /^(消息分组|消息对象|聊天对象|聊天分组|会话对象)\s*[:：]/.test(lines[n + 1]?.trim() || '')) {
        finish();
        continue;
      }
      if (current) current.body.push(line);
    }
    finish();
    if (!messages.length) fail('没找到 QQ 文本消息。每条请以“2024-05-01 12:30:00 昵称(账号)”开头，正文放在下一行。');
    for (const s of sessions) {
      if (!s.rows.length) continue;
      const others = Array.from(s.senders).filter(a => a !== owner);
      const kind = s.hint || (/群聊|群号|讨论组|QQ群/.test(s.title.name) || others.length > 1 ? 'group' : 'private');
      const peer = kind === 'private' ? others[0] || s.title.id : '';
      const room = 'txt-' + kind + '-' + (kind === 'private' ? peer : s.title.id || '群聊');
      for (const row of s.rows) Object.assign(row, {
        conversation:room, conversation_name:s.title.name || (kind === 'group' ? '群聊' : ''), kind, peer
      });
    }
    return {messages, skipped};
  }

  function parseArchive(text, ownerId) {
    if (typeof text !== 'string' || !text.trim()) fail('文件为空，请选择可读的聊天记录。');
    const source = text.replace(/\r\n?/g, '\n').trim();
    if (/^PK\x03\x04|^SQLite/.test(source) || source.includes('\x00'))
      fail('当前文件不是可读文本，请先导出 QQ 文本、JSON 或 JSONL。');
    const json = source.startsWith('{') || source.startsWith('[');
    let data = json ? parseJSON(source) : null;
    const rowsOwner = data?.messages?.find?.(v => v?.owner != null)?.owner;
    const owner = id(String(ownerId ?? '').trim() || data?.owner || rowsOwner || 'me', '本人账号');
    if (!data) data = parseQQ(source, owner);
    if (!Array.isArray(data.messages) || !data.messages.length) fail('没有消息，请检查 messages 数组。');
    if (data.owner != null && id(data.owner, 'owner') !== owner) fail('文件的 owner 与输入的本人账号不一致。');
    const names = new Map(), history = new Map(), metadata = new Map(), dialogs = new Map(), participants = new Set([owner]);
    function remember(person, name) {
      if (!name) return;
      if (!history.has(person)) history.set(person, new Set());
      history.get(person).add(name);
      names.set(person, name);
    }
    const rows = [], usedIds = new Set(), counts = new Map();
    if (Array.isArray(data.people)) for (const p of data.people) {
      if (!object(p)) continue;
      const pid = id(p.id, '人物 ID');
      if (Array.isArray(p.names)) for (const past of p.names) remember(pid, label(past));
      remember(pid, label(p.name));
    }
    if (Array.isArray(data.rooms)) for (const r of data.rooms) {
      if (object(r)) metadata.set(id(r.id, '会话 ID'), r);
    }
    let duplicates = 0, skipped = json ? 0 : data.skipped, ownerSeen = data.owner != null;
    const types = {image:'图片', photo:'照片', audio:'音频', voice:'语音', video:'视频', file:'文件',
      emoji:'表情', sticker:'表情', forward:'转发', link:'链接', reply:'回复'};
    for (let i = 0; i < data.messages.length; i++) {
      const r = data.messages[i], where = '第 ' + (i + 1) + ' 条消息的';
      if (!object(r)) fail(where + '数据应为对象。');
      if (r.owner != null && id(r.owner, where + ' owner') !== owner) fail(where + ' owner 与本人账号不一致。');
      const sender = id(r.sender ?? r.from, where + ' sender');
      const room = id(r.conversation ?? r.room, where + ' conversation');
      const meta = metadata.get(room);
      const kind = r.kind ?? meta?.kind ?? (meta && names.has(room) ? 'private' : meta ? 'group' : '');
      if (kind !== 'private' && kind !== 'group') fail(where + ' kind 请填 private 或 group。');
      const body = r.text ?? (Object.hasOwn(types, r.type) ? '[' + types[r.type] + ']' : undefined);
      if (typeof body !== 'string' || !body.trim() || body.includes('\x00')) fail(where + ' text 应为非空正文。');
      const iso = timestamp(r.time, where);
      const rawId = r.id != null ? id(r.id, where + ' id') : '';
      const rawReply = r.reply_to ?? r.replyTo;
      const reply = rawReply == null || rawReply === '' ? '' : id(rawReply, where + ' reply_to');
      const selected = r.mentions ?? (r.to == null ? [] : [r.to]);
      if (!Array.isArray(selected)) fail(where + ' mentions 应为账号数组。');
      const mentions = [...new Set(selected.map(a => id(a, where + ' mentions')))];
      const topic = label(r.topic), senderName = label(r.sender_name ?? r.senderName);
      ownerSeen ||= sender === owner || r.owner != null;
      if (!dialogs.has(room)) dialogs.set(room, {id:room, name:label(meta?.name), kind, peer:'', known:new Map()});
      const dialog = dialogs.get(room);
      if (kind !== dialog.kind) fail(where + '会话类型冲突，请为私聊和群聊使用不同的会话 ID。');
      if (kind === 'private') {
        const explicit = r.peer ?? meta?.peer ?? (meta && names.has(room) ? room : '');
        const peer = explicit !== '' ? id(explicit, where + ' peer') : sender !== owner ? sender : '';
        if (peer === owner || (peer && sender !== owner && peer !== sender) || (dialog.peer && peer && dialog.peer !== peer))
          fail(where + '私聊参与者不一致，请核对本人账号和会话类型。');
        if (peer) dialog.peer = peer;
      }
      if (rawId) {
        const signature = JSON.stringify([sender, iso, body, reply, mentions, topic]);
        if (dialog.known.has(rawId)) {
          if (dialog.known.get(rawId) !== signature) fail(where + ' ID 在同一会话中对应不同内容，请核对原文件。');
          duplicates++;
          continue;
        }
        dialog.known.set(rawId, signature);
        usedIds.add(rawId);
        counts.set(rawId, (counts.get(rawId) || 0) + 1);
      }
      rows.push({sender, senderName, dialog, roomName:label(r.conversation_name), rawId, iso, body, topic, reply, mentions});
    }
    if (!ownerSeen) fail('未找到本人账号。昵称后有括号时请填括号里的账号，只有昵称时请填写原昵称。仅含他人发言的 JSON 请标明 owner。');

    // Message IDs are local to a room. Keep globally unique ones intact, including reply links.
    // A repeated line without a source ID can be a genuine second utterance.
    let next = 0;
    function fresh() {
      let candidate;
      do { candidate = 'local-' + (++next); } while (usedIds.has(candidate));
      usedIds.add(candidate);
      return candidate;
    }
    for (const r of rows) {
      r.msgId = !r.rawId || counts.get(r.rawId) > 1 ? fresh() : r.rawId;
      if (r.rawId) r.dialog.known.set(r.rawId, r.msgId);
    }
    rows.sort((a,b) => a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0);
    const messages = rows.map(r => {
      participants.add(r.sender);
      remember(r.sender, r.senderName);
      if (r.roomName) r.dialog.name = r.roomName;
      return {id:r.msgId, room:r.dialog.id, sender:r.sender, senderName:r.senderName, time:r.iso.slice(0, 19).replace('T',' '),
        text:r.body, topic:r.topic, replyTo:r.dialog.known.get(r.reply) || '', mentions:r.mentions};
    });
    const rooms = Array.from(dialogs.values(), d => {
      if (d.kind === 'private') {
        if (!d.peer) fail('私聊中只有本人发言，请提供对方账号 peer。');
        participants.add(d.peer);
      }
      return {id:d.id, name:d.name || names.get(d.peer) || d.peer || d.id, kind:d.kind, peer:d.peer};
    });
    const people = Array.from(participants, p => {
      const name = names.get(p) || (p === owner ? '我' : p);
      return {id:p, name, names:[...(history.get(p) || [name])]};
    });
    return {messages, people, rooms, owner, skipped, duplicates};
  }
  host.parseArchive = parseArchive;
})(typeof window === 'undefined' ? globalThis : window);

