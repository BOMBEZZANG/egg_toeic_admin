import { NextResponse } from 'next/server';
import { initializeFirebaseData } from '@/lib/firebase/init-data';

export async function POST() {
  try {
    const success = await initializeFirebaseData();

    if (success) {
      return NextResponse.json({
        success: true,
        message: 'Firebase data initialized successfully with sample questions'
      });
    } else {
      return NextResponse.json({
        success: false,
        message: 'Failed to initialize Firebase data. Using mock mode.'
      }, { status: 500 });
    }
  } catch (error) {
    console.error('Error initializing data:', error);
    return NextResponse.json({
      success: false,
      message: 'Internal server error during data initialization'
    }, { status: 500 });
  }
}