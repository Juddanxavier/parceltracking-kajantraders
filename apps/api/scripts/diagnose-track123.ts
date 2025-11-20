/** @format */

/**
 * Diagnostic script for Track123 API integration
 * Helps identify why tracking data is not being received
 */

import { env } from '../src/config/environment';
import { ProvidersService } from '../src/services/providers';

async function diagnoseTrack123() {
  console.log('🔍 Track123 API Diagnostic Tool\n');
  console.log('═══════════════════════════════════════════════════\n');

  // Step 1: Check configuration
  console.log('1️⃣  Checking Configuration...\n');

  const apiKey = env.TRACK123_API_KEY;
  const provider = ProvidersService.getDefaultProvider();
  const config = ProvidersService.getProviderConfig('track123');

  console.log(`   Default Provider: ${provider}`);
  console.log(`   API Endpoint: ${config.apiEndpoint}`);
  console.log(
    `   API Key: ${apiKey ? `${apiKey.substring(0, 10)}...` : '❌ NOT SET'}`
  );

  if (!apiKey) {
    console.log('\n   ❌ ERROR: TRACK123_API_KEY is not set!');
    console.log('   Please set it in your .env file:\n');
    console.log('   TRACK123_API_KEY=your_api_key_here\n');
    return false;
  }

  if (provider !== 'track123') {
    console.log(
      `\n   ⚠️  WARNING: Default provider is ${provider}, not track123`
    );
    console.log('   Set DEFAULT_TRACKING_PROVIDER=track123 in .env\n');
  }

  console.log('   ✅ Configuration looks good\n');

  // Step 2: Test API connectivity
  console.log('2️⃣  Testing API Connectivity...\n');

  const headers = {
    'Content-Type': 'application/json',
    'Track123-Api-Secret': apiKey,
  };

  try {
    // Test with a known tracking number (UPS example)
    const testTrackingNumber = '1Z999AA10123456784'; // UPS test number

    console.log(`   Testing with tracking number: ${testTrackingNumber}\n`);

    // Step 2a: Import tracking number
    console.log('   📥 Step 1: Importing tracking number...');
    const importRes = await fetch(
      `${config.apiEndpoint}/gateway/open-api/tk/v2.1/track/import`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify([{ trackNo: testTrackingNumber }]),
      }
    );

    console.log(`   Response Status: ${importRes.status}`);

    if (!importRes.ok) {
      const errorText = await importRes.text();
      console.log(`   ❌ Import failed: ${errorText}\n`);

      if (importRes.status === 401 || importRes.status === 403) {
        console.log('   🔑 Authentication Error:');
        console.log('   - Your API key may be invalid or expired');
        console.log('   - Check your Track123 dashboard for the correct key');
        console.log('   - Ensure the key has proper permissions\n');
      }

      return false;
    }

    const importResult = await importRes.json();
    console.log('   Import Response:', JSON.stringify(importResult, null, 2));
    console.log('   ✅ Import successful\n');

    // Step 2b: Query tracking data
    console.log('   📊 Step 2: Querying tracking data...');
    const queryRes = await fetch(
      `${config.apiEndpoint}/gateway/open-api/tk/v2.1/track/query`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          trackNos: [testTrackingNumber],
        }),
      }
    );

    console.log(`   Response Status: ${queryRes.status}`);

    if (!queryRes.ok) {
      const errorText = await queryRes.text();
      console.log(`   ❌ Query failed: ${errorText}\n`);
      return false;
    }

    const queryResult = await queryRes.json();
    console.log('   Query Response:', JSON.stringify(queryResult, null, 2));

    // Step 3: Analyze response
    console.log('\n3️⃣  Analyzing Response...\n');

    // Handle new API response format (v2.1)
    const content = queryResult.data?.accepted?.content;
    const trackingData =
      Array.isArray(content) && content.length > 0
        ? content[0]
        : queryResult.data?.[0];

    if (!trackingData) {
      console.log('   ⚠️  No data returned from Track123\n');
      console.log('   Possible reasons:');
      console.log('   1. Tracking number not yet in carrier system');
      console.log('   2. Tracking number is invalid');
      console.log(
        '   3. Track123 needs time to fetch data (try again in 1-2 minutes)'
      );
      console.log('   4. Carrier API is temporarily unavailable\n');
      return false;
    }

    const courierCode =
      trackingData.courierCode ||
      trackingData.localLogisticsInfo?.courierCode ||
      'Unknown';

    console.log('   ✅ Data received!\n');
    console.log('   Tracking Details:');
    console.log(`   - Courier: ${courierCode}`);
    console.log(
      `   - Status: ${trackingData.status || trackingData.trackingStatus || 'Unknown'}`
    );
    console.log(
      `   - Transit Status: ${trackingData.transitStatus || 'Unknown'}`
    );
    console.log(
      `   - Events: ${trackingData.trackInfo?.length || 0} tracking events`
    );
    console.log(
      `   - Latest Event: ${trackingData.latestEvent?.description || 'None'}`
    );
    console.log(
      `   - Update Time: ${trackingData.updateTime || trackingData.createTime || 'Not available'}\n`
    );

    // Check if tracking has actual events
    if (!trackingData.trackInfo || trackingData.trackInfo.length === 0) {
      console.log('   ⚠️  WARNING: No tracking events yet');
      console.log('   - Tracking number is imported but carrier has no events');
      console.log('   - This is common for newly created labels');
      console.log('   - Wait for carrier to scan the package\n');
    }

    return true;
  } catch (error) {
    console.log('\n   ❌ Error during API test:\n');
    if (error instanceof Error) {
      console.log(`   ${error.message}\n`);

      if (error.message.includes('fetch')) {
        console.log('   🌐 Network Error:');
        console.log('   - Check your internet connection');
        console.log('   - Verify the API endpoint is accessible');
        console.log('   - Check if there is a firewall blocking the request\n');
      }
    } else {
      console.log(`   ${error}\n`);
    }
    return false;
  }
}

// Step 4: Recommendations
function printRecommendations() {
  console.log('\n4️⃣  Recommendations:\n');
  console.log('   📋 Common Issues & Solutions:\n');

  console.log('   Issue: "No data returned"');
  console.log('   Solution:');
  console.log('   - Wait 1-2 minutes after importing, then query again');
  console.log('   - Use a real, active tracking number');
  console.log('   - Check Track123 dashboard to see if tracking is working\n');

  console.log('   Issue: "401/403 Authentication Error"');
  console.log('   Solution:');
  console.log('   - Verify TRACK123_API_KEY in .env file');
  console.log('   - Get a new API key from Track123 dashboard');
  console.log('   - Ensure API key has proper permissions\n');

  console.log('   Issue: "Network/Connection Error"');
  console.log('   Solution:');
  console.log('   - Check internet connection');
  console.log('   - Verify API endpoint URL');
  console.log('   - Check firewall settings\n');

  console.log('   📚 Documentation:');
  console.log('   - Track123 API Docs: https://www.track123.com/api-docs');
  console.log(
    '   - Our Integration Guide: apps/api/docs/TRACK123_INTEGRATION_FIX.md\n'
  );
}

// Run diagnostic
diagnoseTrack123()
  .then((success) => {
    if (success) {
      console.log('═══════════════════════════════════════════════════');
      console.log('✅ Track123 API is working correctly!');
      console.log('═══════════════════════════════════════════════════\n');
    } else {
      printRecommendations();
      console.log('═══════════════════════════════════════════════════');
      console.log('❌ Track123 API diagnostic failed');
      console.log('═══════════════════════════════════════════════════\n');
    }
    process.exit(success ? 0 : 1);
  })
  .catch((error) => {
    console.error('\n💥 Fatal error:', error);
    printRecommendations();
    process.exit(1);
  });
