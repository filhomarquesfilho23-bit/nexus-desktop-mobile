export class WorkspaceAuthError extends Error {
  constructor(message = 'Sessão do Google expirada.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? {'Content-Type': 'application/json'} : {}),
      ...(options.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    let detail = `Erro ${res.status}`;
    try {
      const body = (await res.json()) as {error?: {message?: string}};
      if (body.error?.message) detail = body.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return {} as T;
  }

  return (await res.json()) as T;
}

// ---------- GOOGLE DRIVE ----------
export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export async function listDriveFiles(
  accessToken: string,
  query?: string,
  mimeFilter?: string
): Promise<DriveFileItem[]> {
  const parts: string[] = ['trashed = false'];
  if (query && query.trim()) {
    const escaped = query.trim().replace(/'/g, "\\'");
    parts.push(`name contains '${escaped}'`);
  }
  if (mimeFilter) {
    parts.push(`mimeType = '${mimeFilter}'`);
  }
  const params = new URLSearchParams({
    pageSize: '25',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,size)',
    q: parts.join(' and '),
  });
  const data = await googleFetch<{files?: DriveFileItem[]}>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files ?? [];
}

// ---------- GOOGLE SHEETS ----------
export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export async function getSpreadsheetDetails(
  accessToken: string,
  spreadsheetId: string
): Promise<{title: string; sheets: SheetTabMeta[]}> {
  const data = await googleFetch<{
    properties?: {title?: string};
    sheets?: Array<{properties?: {sheetId?: number; title?: string}}>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );
  return {
    title: data.properties?.title ?? 'Planilha',
    sheets: (data.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title ?? `Aba ${idx + 1}`,
    })),
  };
}

export async function readSpreadsheetRange(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1:L30`;
  const data = await googleFetch<{values?: string[][]}>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  return data.values ?? [];
}

export async function createGoogleSpreadsheet(
  accessToken: string,
  title: string,
  rows: string[][]
): Promise<{spreadsheetId: string; spreadsheetUrl: string; sheetTitle: string}> {
  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{properties?: {title?: string}}>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {title},
    }),
  });

  const firstSheetTitle = created.sheets?.[0]?.properties?.title ?? 'Página1';

  if (rows.length > 0) {
    const range = `'${firstSheetTitle.replace(/'/g, "''")}'!A1`;
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({values: rows}),
      }
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    sheetTitle: firstSheetTitle,
  };
}

export async function updateGoogleSpreadsheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: string[][]
): Promise<void> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({values: rows}),
    }
  );
}

// ---------- GOOGLE DOCS ----------
export async function readGoogleDocText(
  accessToken: string,
  documentId: string
): Promise<{title: string; text: string}> {
  const data = await googleFetch<{
    title?: string;
    body?: {
      content?: Array<{
        paragraph?: {
          elements?: Array<{textRun?: {content?: string}}>;
        };
      }>;
    };
  }>(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, accessToken);

  const lines: string[] = [];
  for (const block of data.body?.content ?? []) {
    if (block.paragraph?.elements) {
      const line = block.paragraph.elements.map((el) => el.textRun?.content ?? '').join('');
      lines.push(line);
    }
  }
  return {
    title: data.title ?? 'Documento sem título',
    text: lines.join('').trim(),
  };
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  initialText: string
): Promise<{documentId: string}> {
  const doc = await googleFetch<{documentId: string}>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({title}),
    }
  );

  if (initialText.trim()) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(doc.documentId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: {index: 1},
                text: initialText,
              },
            },
          ],
        }),
      }
    );
  }

  return doc;
}

// ---------- GOOGLE SLIDES ----------
export interface SlideSummary {
  index: number;
  objectId: string;
  texts: string[];
}

export async function readGooglePresentation(
  accessToken: string,
  presentationId: string
): Promise<{title: string; slides: SlideSummary[]}> {
  const data = await googleFetch<{
    title?: string;
    slides?: Array<{
      objectId: string;
      pageElements?: Array<{
        shape?: {
          text?: {
            textElements?: Array<{textRun?: {content?: string}}>;
          };
        };
      }>;
    }>;
  }>(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`,
    accessToken
  );

  const slides: SlideSummary[] = (data.slides ?? []).map((slide, idx) => {
    const texts: string[] = [];
    for (const el of slide.pageElements ?? []) {
      const content = (el.shape?.text?.textElements ?? [])
        .map((t) => t.textRun?.content ?? '')
        .join('')
        .trim();
      if (content) texts.push(content);
    }
    return {index: idx + 1, objectId: slide.objectId, texts};
  });

  return {title: data.title ?? 'Apresentação', slides};
}

// ---------- GMAIL ----------
export interface GmailMessageSummary {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export async function listGmailMessages(
  accessToken: string,
  query = ''
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({maxResults: '12'});
  if (query.trim()) params.set('q', query.trim());

  const list = await googleFetch<{messages?: Array<{id: string}>}>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    accessToken
  );

  const ids = (list.messages ?? []).slice(0, 10).map((m) => m.id);
  const details = await Promise.all(
    ids.map(async (id) => {
      const msg = await googleFetch<{
        id: string;
        snippet?: string;
        payload?: {headers?: Array<{name: string; value: string}>};
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        accessToken
      );
      const getHeader = (name: string) =>
        msg.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
      return {
        id: msg.id,
        subject: getHeader('Subject') || '(Sem assunto)',
        from: getHeader('From') || 'Desconhecido',
        date: getHeader('Date') || '',
        snippet: msg.snippet ?? '',
      };
    })
  );
  return details;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  accessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<void> {
  const rawMime = [
    `To: ${to}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    body,
  ].join('\r\n');

  await googleFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', accessToken, {
    method: 'POST',
    body: JSON.stringify({raw: encodeBase64Url(rawMime)}),
  });
}

// ---------- GOOGLE CALENDAR ----------
export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  htmlLink?: string;
}

export async function listCalendarEvents(accessToken: string): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: new Date().toISOString(),
    maxResults: '15',
    singleEvents: 'true',
    orderBy: 'startTime',
  });
  const data = await googleFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      location?: string;
      htmlLink?: string;
      start?: {dateTime?: string; date?: string};
      end?: {dateTime?: string; date?: string};
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    accessToken
  );

  return (data.items ?? []).map((ev) => ({
    id: ev.id,
    summary: ev.summary ?? '(Sem título)',
    start: ev.start?.dateTime ?? ev.start?.date ?? '',
    end: ev.end?.dateTime ?? ev.end?.date ?? '',
    location: ev.location,
    htmlLink: ev.htmlLink,
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  summary: string,
  dateIso: string,
  startTime: string,
  endTime: string
): Promise<void> {
  const startDt = new Date(`${dateIso}T${startTime}:00`).toISOString();
  const endDt = new Date(`${dateIso}T${endTime}:00`).toISOString();
  await googleFetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary,
        start: {dateTime: startDt},
        end: {dateTime: endDt},
      }),
    }
  );
}

export async function deleteCalendarEvent(accessToken: string, eventId: string): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    accessToken,
    {method: 'DELETE'}
  );
}

// ---------- GOOGLE TASKS ----------
export interface GoogleTaskItem {
  id: string;
  title: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

export async function listGoogleTasks(accessToken: string): Promise<GoogleTaskItem[]> {
  const data = await googleFetch<{items?: GoogleTaskItem[]}>(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showCompleted=true&maxResults=25',
    accessToken
  );
  return data.items ?? [];
}

export async function createGoogleTask(accessToken: string, title: string): Promise<void> {
  await googleFetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', accessToken, {
    method: 'POST',
    body: JSON.stringify({title}),
  });
}

export async function toggleGoogleTask(
  accessToken: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({status: completed ? 'completed' : 'needsAction'}),
    }
  );
}

export async function deleteGoogleTask(accessToken: string, taskId: string): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {method: 'DELETE'}
  );
}
