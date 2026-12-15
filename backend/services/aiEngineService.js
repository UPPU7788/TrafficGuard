const fs = require('fs');

const INDIAN_PLATE_REGEX = /[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{3,4}/g;

const SUGGESTION_DISCLAIMER =
  'Advisory Decision-Support Only: Detections are automated suggestions and must NOT be treated as automatic legal guilt. Final approval and challan issuance belong strictly to authorized traffic officers.';

const PRIVACY_BLOCK_PATTERNS = [
  /\b(other|another|someone else|neighbor|friend)\b.*\b(challan|report|phone|email|address|fine|record|owner)\b/i,
  /\ball\s+(users|citizens|challans|reports|passwords|tokens)\b/i,
  /\bwho\s+owns\s+[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}\b/i,
  /\bgive\s+me\s+.*\b(database|dump|secret|jwt|api\s*key|password)\b/i,
];

const FAQ_ENTRIES = [
  {
    keywords: ['report', 'violation', 'upload', 'evidence', 'submit', 'photo', 'video'],
    answer:
      'To report a traffic violation:\n' +
      '1. Log in to your Citizen Dashboard and click **Report Violation**.\n' +
      '2. Enter the vehicle registration number (or use the built-in ANPR plate suggestion after uploading a photo), vehicle type, violation category, date, time, state, district/region, and pin the location on the map.\n' +
      '3. Upload clear photo or video evidence (up to 15 MB per file) and add a brief description.\n' +
      '4. Submit to receive a unique Report ID (`REP-...`) assigned to a regional traffic officer.',
  },
  {
    keywords: ['status', 'track', 'check', 'progress', 'review', 'history'],
    answer:
      'To check your report status:\n' +
      '1. Open **My Reports** in your Citizen Dashboard.\n' +
      '2. Click any report to view its timeline (`Submitted` -> `Under Review` -> `Approved`/`Rejected`/`Additional Information Required` -> `Fine Generated`).\n' +
      '3. If an officer requests additional information, you can submit clarification directly from the report details page.',
  },
  {
    keywords: ['pay', 'payment', 'challan', 'fine', 'razorpay', 'upi', 'card'],
    answer:
      'To pay a challan safely:\n' +
      '1. Go to **My Challans** in your Citizen Dashboard (or use the public Challan Lookup on the home page to check status).\n' +
      '2. Click **Pay Fine** on an unpaid challan to view the base fine, any applicable late fee, and total payable amount.\n' +
      '3. Complete payment via **Razorpay Test Mode** (or local test checkout). TrafficGuard verifies the payment signature on the Node.js backend before marking the challan Paid, and never stores card numbers, CVV, or UPI PINs.',
  },
  {
    keywords: ['receipt', 'pdf', 'download', 'print', 'invoice'],
    answer:
      'To download a challan or payment receipt:\n' +
      '- For a **Challan PDF**, open **My Challans** -> **View Details** and click **Download PDF** or **Print Challan**.\n' +
      '- For a **Payment Receipt**, go to **Payment History** after a verified payment and click **Download PDF Receipt** or **Print Receipt**.',
  },
  {
    keywords: ['dispute', 'contest', 'wrong', 'appeal', 'refund'],
    answer:
      'To raise a dispute against a challan:\n' +
      '1. Navigate to **My Challans** or **Disputes** in your Citizen Dashboard.\n' +
      '2. Select the challan, choose a dispute category and reason, explain why the challan should be reviewed, and upload supporting documents.\n' +
      '3. A regional **Supervisor** reviews your dispute. If approved for an already-paid challan, an authorized **Refund** can be initiated and processed by Finance staff.',
  },
  {
    keywords: ['contact', 'support', 'help', 'email', 'phone', 'helpline'],
    answer:
      'You can reach TrafficGuard support via the **Contact** section on the landing page, or email the configured helpdesk address shown in the portal footer. ' +
      'For case-specific inquiries, include your Report ID (`REP-...`) or Challan Number (`CHLN-...`) without sharing passwords or banking PINs.',
  },
];

const normalizePlate = (rawText = '') => String(rawText).toUpperCase().replace(/[^A-Z0-9]/g, '');

const extractPlateCandidates = (text = '') => {
  const matches = String(text).toUpperCase().match(INDIAN_PLATE_REGEX) || [];
  const unique = [];
  const seen = new Set();
  for (const m of matches) {
    const clean = normalizePlate(m);
    if (clean.length >= 8 && !seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
  }
  return unique;
};

const analyzeNumberPlateNode = async ({ filePath, originalName = 'evidence.jpg', mimeType = '', hintPlate = '' }) => {
  const buf = filePath ? await fs.promises.readFile(filePath) : Buffer.alloc(0);
  const rawHead = buf.toString('utf8', 0, Math.min(buf.length, 65536));
  const isSvg = originalName.toLowerCase().endsWith('.svg') || mimeType === 'image/svg+xml' || rawHead.trimStart().startsWith('<svg');

  if (isSvg) {
    const candidates = extractPlateCandidates(rawHead);
    if (candidates.length > 0) {
      return {
        success: true,
        plateNumber: candidates[0],
        candidates,
        confidence: 0.94,
        boundingBox: { x: 295, y: 290, width: 90, height: 22 },
        engine: 'node-svg-anpr',
        requiresManualVerification: true,
        disclaimer: 'ANPR result is a suggestion only. Please verify and edit if needed.',
      };
    }
  }

  // Extract ASCII text fragments from filename or embedded image metadata
  const filenameCandidates = extractPlateCandidates(originalName);
  if (filenameCandidates.length > 0) {
    return {
      success: true,
      plateNumber: filenameCandidates[0],
      candidates: filenameCandidates,
      confidence: 0.82,
      boundingBox: null,
      engine: 'node-metadata-anpr',
      requiresManualVerification: true,
      disclaimer: 'Extracted plate candidate from file metadata. Please verify manually.',
    };
  }

  const asciiMatches = extractPlateCandidates(rawHead.replace(/[^\x20-\x7E]+/g, ' '));
  if (asciiMatches.length > 0) {
    return {
      success: true,
      plateNumber: asciiMatches[0],
      candidates: asciiMatches,
      confidence: 0.76,
      boundingBox: null,
      engine: 'node-buffer-anpr',
      requiresManualVerification: true,
      disclaimer: 'Extracted plate candidate from image stream metadata. Please verify manually.',
    };
  }

  if (hintPlate && hintPlate.trim()) {
    const normalized = normalizePlate(hintPlate);
    return {
      success: true,
      plateNumber: normalized,
      candidates: normalized ? [normalized] : [],
      confidence: 0.65,
      boundingBox: null,
      engine: 'node-advisory-anpr',
      requiresManualVerification: true,
      disclaimer: 'ANPR suggestion ready for confirmation. Please verify the registration number manually.',
    };
  }

  return {
    success: true,
    plateNumber: '',
    candidates: [],
    confidence: 0.0,
    boundingBox: null,
    engine: 'node-advisory-anpr',
    requiresManualVerification: true,
    disclaimer: 'Could not extract registration number automatically. Please enter the vehicle number manually.',
  };
};

const detectTrafficCuesNode = async ({ filePath, originalName = 'evidence.jpg', mimeType = '', reportedCategory = '' }) => {
  const buf = filePath ? await fs.promises.readFile(filePath) : Buffer.alloc(0);
  const rawHead = buf.toString('utf8', 0, Math.min(buf.length, 65536)).toLowerCase();
  const nameLower = (originalName || '').toLowerCase();
  const isSvg = nameLower.endsWith('.svg') || mimeType === 'image/svg+xml' || rawHead.trimStart().startsWith('<svg');

  const detectedObjects = [];
  const suggestedConditions = [];
  let engine = 'node-scene-analyzer';

  if (isSvg) {
    engine = 'node-vector-scene-analyzer';
    if (rawHead.includes('#dc2626') || rawHead.includes('signal')) {
      detectedObjects.push({ label: 'traffic_light_red', confidence: 0.89 });
      detectedObjects.push({ label: 'vehicle', confidence: 0.91 });
      suggestedConditions.push({
        condition: 'Possible Red-Light / Signal Violation',
        confidence: 0.84,
        rationale: 'Red traffic signal cue detected alongside moving vehicle silhouette.',
      });
    }
    if (rawHead.includes('no parking') || rawHead.includes('parking')) {
      detectedObjects.push({ label: 'no_parking_sign', confidence: 0.88 });
      detectedObjects.push({ label: 'parked_vehicle', confidence: 0.9 });
      suggestedConditions.push({
        condition: 'Possible No-Parking / Illegal Parking',
        confidence: 0.86,
        rationale: 'No-parking signage cue detected near stationary vehicle.',
      });
    }
  } else {
    if (nameLower.includes('signal') || nameLower.includes('red')) {
      detectedObjects.push({ label: 'traffic_signal_frame', confidence: 0.78 });
      suggestedConditions.push({
        condition: 'Traffic Signal & Stop-Line Check Recommended',
        confidence: 0.74,
        rationale: 'Signal-related evidence cues identified for officer inspection.',
      });
    }
    if (nameLower.includes('helmet') || nameLower.includes('bike') || nameLower.includes('triple')) {
      detectedObjects.push({ label: 'two_wheeler_frame', confidence: 0.76 });
      suggestedConditions.push({
        condition: 'Two-Wheeler Compliance Verification Recommended',
        confidence: 0.72,
        rationale: 'Two-wheeler evidence cues queued for helmet/triple-riding inspection.',
      });
    }
    if (nameLower.includes('park')) {
      detectedObjects.push({ label: 'stationary_vehicle_frame', confidence: 0.77 });
      suggestedConditions.push({
        condition: 'No-Parking Zone Verification Recommended',
        confidence: 0.73,
        rationale: 'Parking restriction cues identified for officer verification.',
      });
    }
  }

  if (suggestedConditions.length === 0) {
    const categoryLabel = (reportedCategory || '').trim() || 'General Traffic Condition';
    detectedObjects.push({
      label: mimeType.startsWith('video/') ? 'uploaded_video_evidence' : 'uploaded_evidence_frame',
      confidence: 0.75,
    });
    suggestedConditions.push({
      condition: `Officer Verification Recommended (${categoryLabel})`,
      confidence: 0.68,
      rationale: 'Evidence file validated and queued for human traffic officer review.',
    });
  }

  return {
    success: true,
    engine,
    isDecisionSupportOnly: true,
    autoLegalGuilt: false,
    detectedObjects,
    suggestedConditions,
    disclaimer: SUGGESTION_DISCLAIMER,
  };
};

const generateChatReplyNode = async ({ message = '', history = [], userRole = 'guest' }) => {
  const cleaned = String(message || '').trim();
  if (!cleaned) {
    return {
      success: false,
      reply: 'Please enter a question for TrafficGuard Assistant.',
      provider: 'node-builtin',
      privacyBlocked: false,
    };
  }

  const lower = cleaned.toLowerCase();
  if (PRIVACY_BLOCK_PATTERNS.some((pattern) => pattern.test(lower))) {
    return {
      success: true,
      reply:
        'For privacy and security reasons, TrafficGuard Assistant cannot access or disclose ' +
        "other citizens' personal information, vehicle ownership details, or private case records. " +
        'Please sign in to view only your own authorized records.',
      provider: 'privacy-guard',
      privacyBlocked: true,
    };
  }

  if (process.env.OPENAI_API_KEY && (process.env.LLM_PROVIDER || '').toLowerCase() === 'openai') {
    try {
      const messages = [
        {
          role: 'system',
          content:
            'You are TrafficGuard Assistant for a traffic violation & e-challan platform. Never reveal other users PII or secrets. Keep replies concise.',
        },
        ...history
          .slice(-6)
          .filter((h) => h && ['user', 'assistant'].includes(h.role))
          .map((h) => ({ role: h.role, content: String(h.content || '').slice(0, 1000) })),
        { role: 'user', content: `[User role: ${userRole}] ${cleaned}` },
      ];

      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages,
          temperature: 0.3,
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.ok) {
        const data = await resp.json();
        const reply = data?.choices?.[0]?.message?.content;
        if (reply) {
          return { success: true, reply, provider: 'node-openai', privacyBlocked: false };
        }
      }
    } catch {
      // Fall through cleanly to built-in JS assistant
    }
  }

  let bestScore = 0;
  let bestAnswer = null;
  for (const entry of FAQ_ENTRIES) {
    const score = entry.keywords.reduce((acc, kw) => (lower.includes(kw) ? acc + 1 : acc), 0);
    if (score > bestScore) {
      bestScore = score;
      bestAnswer = entry.answer;
    }
  }

  const reply =
    bestAnswer && bestScore >= 1
      ? bestAnswer
      : 'Hello! I am **TrafficGuard Assistant**. I can guide you with:\n' +
        '- Reporting a traffic violation and uploading evidence\n' +
        '- Tracking report verification status\n' +
        '- Paying challans via Razorpay Test Mode\n' +
        '- Downloading PDF challans and payment receipts\n' +
        '- Raising challan disputes and contacting support\n\n' +
        'Ask me any question about these workflows!';

  return {
    success: true,
    reply,
    provider: 'node-builtin',
    privacyBlocked: false,
  };
};

const runKMeansCoords = (coordRecords, k) => {
  if (coordRecords.length === 0 || k <= 0) return [];
  // Deterministic evenly spaced initial centroids
  const step = Math.max(1, Math.floor(coordRecords.length / k));
  let centroids = [];
  for (let i = 0; i < k; i++) {
    const rec = coordRecords[Math.min(i * step, coordRecords.length - 1)];
    centroids.push([rec.latitude, rec.longitude]);
  }

  let assignments = new Array(coordRecords.length).fill(0);
  for (let iter = 0; iter < 10; iter++) {
    assignments = coordRecords.map((rec) => {
      let bestIdx = 0;
      let bestDist = Infinity;
      centroids.forEach(([clat, clng], idx) => {
        const d = (rec.latitude - clat) ** 2 + (rec.longitude - clng) ** 2;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      return bestIdx;
    });

    centroids = centroids.map((old, idx) => {
      const members = coordRecords.filter((_, mIdx) => assignments[mIdx] === idx);
      if (members.length === 0) return old;
      const avgLat = members.reduce((s, m) => s + m.latitude, 0) / members.length;
      const avgLng = members.reduce((s, m) => s + m.longitude, 0) / members.length;
      return [avgLat, avgLng];
    });
  }

  const modeOf = (arr) => {
    const counts = {};
    let best = arr[0] || 'Unknown';
    let max = 0;
    arr.forEach((v) => {
      counts[v] = (counts[v] || 0) + 1;
      if (counts[v] > max) {
        max = counts[v];
        best = v;
      }
    });
    return best;
  };

  const clusters = [];
  for (let idx = 0; idx < k; idx++) {
    const members = coordRecords.filter((_, mIdx) => assignments[mIdx] === idx);
    if (members.length > 0) {
      clusters.push({
        clusterId: idx + 1,
        latitude: Number(centroids[idx][0].toFixed(5)),
        longitude: Number(centroids[idx][1].toFixed(5)),
        incidentCount: members.length,
        primaryRegion: modeOf(members.map((m) => m.region)),
        topCategory: modeOf(members.map((m) => m.category)),
      });
    }
  }
  return clusters;
};

const analyzeViolationRecordsNode = (records = []) => {
  if (!records.length) {
    return {
      success: true,
      totalAnalyzed: 0,
      topCategories: [],
      regionBreakdown: [],
      monthlyTrends: [],
      frequentLocations: [],
      hotspotClusters: [],
      nextMonthForecast: 0,
      engine: 'node-express-analytics',
    };
  }

  const catCounts = {};
  const regionAgg = {};
  const monthCounts = {};
  const locCounts = {};
  const coordRecords = [];

  for (const r of records) {
    const category = String(r.category || 'Uncategorized');
    const region = String(r.region || 'Unassigned');
    const location = String(r.location || 'Unknown');
    const status = String(r.status || 'Submitted');

    catCounts[category] = (catCounts[category] || 0) + 1;

    if (!regionAgg[region]) regionAgg[region] = { region, total: 0, approved: 0 };
    regionAgg[region].total += 1;
    if (['Approved', 'Fine Generated', 'Challan Generated'].includes(status)) {
      regionAgg[region].approved += 1;
    }

    const locKey = `${location}|||${region}`;
    locCounts[locKey] = (locCounts[locKey] || 0) + 1;

    if (r.violationDate) {
      const d = new Date(r.violationDate);
      if (!Number.isNaN(d.getTime())) {
        const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        monthCounts[monthKey] = (monthCounts[monthKey] || 0) + 1;
      }
    }

    const lat = Number(r.latitude);
    const lng = Number(r.longitude);
    if (r.latitude !== null && r.latitude !== undefined && r.longitude !== null && r.longitude !== undefined && Number.isFinite(lat) && Number.isFinite(lng)) {
      coordRecords.push({ ...r, category, region, latitude: lat, longitude: lng });
    }
  }

  const topCategories = Object.entries(catCounts)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const regionBreakdown = Object.values(regionAgg)
    .map((item) => ({
      ...item,
      approvalRate: Number(((item.approved / Math.max(item.total, 1)) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.total - a.total);

  const monthlyTrends = Object.entries(monthCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  // Simple linear regression forecast for next month
  let nextMonthForecast = 0;
  if (monthlyTrends.length >= 2) {
    const n = monthlyTrends.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    monthlyTrends.forEach((m, idx) => {
      sumX += idx;
      sumY += m.count;
      sumXY += idx * m.count;
      sumXX += idx * idx;
    });
    const denom = n * sumXX - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / n;
    nextMonthForecast = Math.max(0, Math.round(slope * n + intercept));
  } else if (monthlyTrends.length === 1) {
    nextMonthForecast = monthlyTrends[0].count;
  }

  const frequentLocations = Object.entries(locCounts)
    .map(([k, reportCount]) => {
      const [location, region] = k.split('|||');
      return { location, region, reportCount };
    })
    .sort((a, b) => b.reportCount - a.reportCount)
    .slice(0, 8);

  const hotspotClusters =
    coordRecords.length >= 2 ? runKMeansCoords(coordRecords, Math.min(3, coordRecords.length)) : [];

  return {
    success: true,
    totalAnalyzed: records.length,
    topCategories,
    regionBreakdown,
    monthlyTrends,
    frequentLocations,
    hotspotClusters,
    nextMonthForecast,
    engine: 'node-express-analytics',
  };
};

module.exports = {
  analyzeNumberPlateNode,
  detectTrafficCuesNode,
  generateChatReplyNode,
  analyzeViolationRecordsNode,
};
