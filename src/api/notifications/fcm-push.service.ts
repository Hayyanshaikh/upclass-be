import { Injectable } from '@nestjs/common';
import type { Messaging } from 'firebase-admin/messaging';

import { PrismaService } from '../../database/prisma.service.ts';

export type PushPayload = {
  title: string;
  body: string;
  linkUrl?: string | null;
};

const BATCH_SIZE = 500;
const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

// Dummy-until-configured FCM integration: when the Firebase service account
// env values are absent every send is a silent no-op, so the rest of the
// notification pipeline works unchanged.
@Injectable()
export class FcmPushService {
  private messaging: Messaging | null = null;
  private initialized = false;

  constructor(private readonly prisma: PrismaService) {}

  isConfigured(): boolean {
    return Boolean(
      process.env.FIREBASE_PROJECT_ID?.trim() &&
        process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
        process.env.FIREBASE_PRIVATE_KEY?.trim(),
    );
  }

  async sendToUsers(
    userIds: string[],
    payload: PushPayload,
  ): Promise<void> {
    if (userIds.length === 0) return;

    const messaging = await this.getMessaging();

    if (!messaging) return;

    const devices = await this.prisma.fcmToken.findMany({
      where: { userId: { in: [...new Set(userIds)] } },
      select: { token: true },
    });

    if (devices.length === 0) return;

    const tokens = devices.map((device) => device.token);

    // Data-only on purpose: with a `notification` payload the Firebase SDK in
    // the service worker displays it itself and our onBackgroundMessage
    // showNotification runs too, producing two OS notifications per push.
    const data: Record<string, string> = {
      title: payload.title,
      body: payload.body,
    };

    if (payload.linkUrl) data.linkUrl = payload.linkUrl;

    for (let index = 0; index < tokens.length; index += BATCH_SIZE) {
      const batch = tokens.slice(index, index + BATCH_SIZE);
      const response = await messaging.sendEachForMulticast({
        tokens: batch,
        data,
      });

      const invalidTokens = response.responses
        .map((result, resultIndex) =>
          !result.success && result.error?.code &&
          INVALID_TOKEN_CODES.has(result.error.code)
            ? batch[resultIndex]
            : null,
        )
        .filter((token): token is string => Boolean(token));

      if (invalidTokens.length > 0) {
        await this.prisma.fcmToken.deleteMany({
          where: { token: { in: invalidTokens } },
        });
      }
    }
  }

  private async getMessaging(): Promise<Messaging | null> {
    if (this.initialized) return this.messaging;

    this.initialized = true;

    if (!this.isConfigured()) {
      this.messaging = null;
      return null;
    }

    const { cert, getApps, initializeApp } = await import(
      'firebase-admin/app'
    );
    const { getMessaging } = await import('firebase-admin/messaging');

    const app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID!.trim(),
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL!.trim(),
          privateKey: process.env.FIREBASE_PRIVATE_KEY!.trim().replace(
            /\\n/g,
            '\n',
          ),
        }),
      });

    this.messaging = getMessaging(app);

    return this.messaging;
  }
}
