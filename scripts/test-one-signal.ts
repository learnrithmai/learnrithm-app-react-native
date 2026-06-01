/**
 * OneSignal Backend Test Script
 *
 * This script tests the OneSignal backend integration for sending push notifications.
 * It can be run standalone or integrated into a backend test suite.
 *
 * Prerequisites:
 * - Node.js environment
 * - EXPO_PUBLIC_ONESIGNAL_APP_ID environment variable
 * - OneSignal REST API Key (from OneSignal dashboard)
 *
 * Usage:
 *   npx tsx scripts/test-one-signal.ts
 *
 * Or run with a specific player ID:
 *   PLAYER_ID=xxx npx tsx scripts/test-one-signal.ts
 */

// OneSignal REST API Configuration
const ONESIGNAL_APP_ID = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || '54290f9b-1538-48b0-9262-d43cb7153c8a';
const ONESIGNAL_API_KEY = process.env.ONESIGNAL_REST_API_KEY || '';

// API endpoint for sending notifications
const ONESIGNAL_API_URL = 'https://onesignal.com/api/v1/notifications';

/**
 * Test notification templates
 */
type NotificationData = { type: string; [key: string]: string };

type NotificationTemplate = {
  headings: { en: string };
  contents: { en: string };
  data?: NotificationData;
};

const notificationTemplates: Record<string, NotificationTemplate> = {
  basic: {
    headings: { en: 'Test Notification' },
    contents: { en: 'This is a test notification from Learnrithm!' },
  },
  course_update: {
    headings: { en: '📚 Course Updated!' },
    contents: { en: 'Your course "Mathematics 101" has new content available.' },
    data: { type: 'course', courseId: '123' },
  },
  quiz_reminder: {
    headings: { en: '🧠 Quiz Reminder!' },
    contents: { en: 'Don\'t forget to complete your daily quiz!' },
    data: { type: 'quiz', quizId: '456' },
  },
  streak_alert: {
    headings: { en: '🔥 Keep Your Streak Alive!' },
    contents: { en: 'You have a 5-day learning streak! Keep it going!' },
    data: { type: 'streak_reminder' },
  },
  achievement: {
    headings: { en: '🏆 Achievement Unlocked!' },
    contents: { en: 'Congratulations! You\'ve earned a new badge!' },
    data: { type: 'achievement', badgeId: 'fast_learner' },
  },
};

/**
 * Send a test notification to a specific player ID
 */
async function sendTestNotification(playerId: string, template: keyof typeof notificationTemplates = 'basic') {
  if (!ONESIGNAL_API_KEY) {
    console.error('❌ ONESIGNAL_REST_API_KEY environment variable not set');
    console.log('💡 Get your API key from: https://app.onesignal.com/apps > Settings > Keys & IDs');
    return false;
  }

  const notification = notificationTemplates[template];

  console.log(`\n📤 Sending test notification to Player ID: ${playerId.substring(0, 12)}...`);
  console.log(`📝 Template: ${template}`);
  console.log(`📋 Content: "${notification.contents.en}"`);

  try {
    const response = await fetch(ONESIGNAL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        include_player_ids: [playerId],
        headings: notification.headings,
        contents: notification.contents,
        data: notification.data ?? { type: 'test' },
        ios_badgeType: 'Increase',
        ios_badgeCount: 1,
      }),
    });

    const result = await response.json();

    if (response.ok) {
      console.log('✅ Notification sent successfully!');
      console.log(`📊 Recipients: ${result.recipients || 1}`);
      return true;
    } else {
      console.error('❌ Failed to send notification');
      console.error(`Error: ${result.errors ? JSON.stringify(result.errors) : 'Unknown error'}`);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Network error sending notification:', error.message);
    return false;
  }
}

/**
 * Send a broadcast notification to all subscribed users
 */
async function sendBroadcastNotification(template: keyof typeof notificationTemplates = 'basic') {
  if (!ONESIGNAL_API_KEY) {
    console.error('❌ ONESIGNAL_REST_API_KEY environment variable not set');
    return false;
  }

  const notification = notificationTemplates[template];

  console.log(`\n📤 Sending BROADCAST notification to ALL subscribers`);
  console.log(`📝 Template: ${template}`);
  console.log(`⚠️  WARNING: This will send to ALL subscribed users!`);

  try {
    const response = await fetch(ONESIGNAL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${ONESIGNAL_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        included_segments: ['Subscribed Users'],
        headings: notification.headings,
        contents: notification.contents,
        data: notification.data ?? { type: 'broadcast' },
        ios_badgeType: 'Increase',
        ios_badgeCount: 1,
      }),
    });

    const result = await response.json();

    if (response.ok) {
      console.log('✅ Broadcast notification sent successfully!');
      console.log(`📊 Recipients: ${result.recipients || 'unknown'}`);
      return true;
    } else {
      console.error('❌ Failed to send broadcast notification');
      console.error(`Error: ${result.errors ? JSON.stringify(result.errors) : 'Unknown error'}`);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Network error sending broadcast notification:', error.message);
    return false;
  }
}

/**
 * Test notification to a specific user ID (requires backend user lookup)
 */
async function sendTestNotificationToUser(userId: string) {
  console.log(`\n📤 Sending test notification to User ID: ${userId}`);

  // In a real implementation, you would:
  // 1. Query your database for the user's OneSignal Player ID
  // 2. Use that Player ID to send the notification

  // For now, we'll use a placeholder
  console.log('💡 This requires backend integration to look up the user\'s Player ID');
  console.log('💡 In production, use your backend API to send notifications');

  // Example: call your backend endpoint
  // const response = await fetch(`${API_URL}/onesignal/send-notification`, {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
  //   body: JSON.stringify({ userId, message: 'Test notification' }),
  // });

  return false;
}

/**
 * Interactive test menu
 */
async function interactiveTestMenu() {
  const readline = require('readline');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt: string): Promise<string> => {
    return new Promise(resolve => rl.question(prompt, resolve));
  };

  console.log('\n🔔 OneSignal Backend Test Suite');
  console.log('================================\n');
  console.log(`App ID: ${ONESIGNAL_APP_ID}`);
  console.log(`API Key: ${ONESIGNAL_API_KEY ? '✅ Set' : '❌ Not set'}\n`);

  while (true) {
    console.log('\nChoose an option:');
    console.log('1. Send test notification to specific Player ID');
    console.log('2. Send broadcast notification (ALL users)');
    console.log('3. Send different notification templates');
    console.log('4. View notification templates');
    console.log('5. Exit');

    const choice = await question('\nEnter option (1-5): ');

    switch (choice.trim()) {
      case '1': {
        const playerId = await question('Enter Player ID: ');
        await sendTestNotification(playerId);
        break;
      }
      case '2': {
        const confirm = await question('Are you sure you want to send to ALL users? (yes/no): ');
        if (confirm.toLowerCase() === 'yes') {
          await sendBroadcastNotification();
        } else {
          console.log('❌ Cancelled');
        }
        break;
      }
      case '3': {
        console.log('\nTemplates:');
        Object.keys(notificationTemplates).forEach((key, index) => {
          console.log(`${index + 1}. ${key}`);
        });
        const templateChoice = await question('Choose template (1-5): ');
        const templates = Object.keys(notificationTemplates) as Array<keyof typeof notificationTemplates>;
        const template = templates[parseInt(templateChoice) - 1];
        if (template) {
          const playerId = await question('Enter Player ID (or press Enter for broadcast): ');
          if (playerId.trim()) {
            await sendTestNotification(playerId, template);
          } else {
            await sendBroadcastNotification(template);
          }
        }
        break;
      }
      case '4': {
        console.log('\n📋 Notification Templates:');
        console.log('================================');
        Object.entries(notificationTemplates).forEach(([key, value]) => {
          console.log(`\n${key}:`);
          console.log(`  Heading: ${value.headings.en}`);
          console.log(`  Content: ${value.contents.en}`);
          if (value.data !== undefined) {
            console.log(`  Data: ${JSON.stringify(value.data)}`);
          }
        });
        break;
      }
      case '5': {
        rl.close();
        console.log('\n👋 Goodbye!');
        process.exit(0);
      }
      default: {
        console.log('❌ Invalid option');
      }
    }
  }
}

/**
 * Quick test from command line
 */
async function quickTest() {
  const playerId = process.env.PLAYER_ID || process.argv[2];

  if (!playerId) {
    console.error('❌ No Player ID provided');
    console.log('\nUsage:');
    console.log('  PLAYER_ID=<player_id> npx tsx scripts/test-one-signal.ts');
    console.log('  Or: npx tsx scripts/test-one-signal.ts <player_id>');
    console.log('\nFor interactive mode, run without arguments:');
    console.log('  npx tsx scripts/test-one-signal.ts');
    process.exit(1);
  }

  console.log('🔔 OneSignal Backend Test - Quick Test Mode\n');
  console.log(`App ID: ${ONESIGNAL_APP_ID}`);
  console.log(`API Key: ${ONESIGNAL_API_KEY ? '✅ Set' : '❌ Not set'}\n`);

  const success = await sendTestNotification(playerId);

  process.exit(success ? 0 : 1);
}

// Main execution
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length > 0 || process.env.PLAYER_ID) {
    // Quick test mode
    quickTest();
  } else {
    // Interactive mode
    interactiveTestMenu();
  }
}

export {
  sendTestNotification,
  sendBroadcastNotification,
  notificationTemplates,
};
