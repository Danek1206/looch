const nodemailer = require('nodemailer');
const twilio = require('twilio');

// Email configuration (using Gmail as example)
// For production, use environment variables
const emailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'your-email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your-app-password'
  }
});

// Twilio configuration (optional - set in environment)
const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

const TWILIO_PHONE = process.env.TWILIO_PHONE_NUMBER;

// Generate 6-digit verification code
const generateCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const sendEmailVerification = async (email, code) => {
  try {
    // For development/testing, log the code instead of sending
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log(`[EMAIL VERIFICATION] Code for ${email}: ${code}`);
      return { success: true, code: code }; // Return code for testing
    }

    await emailTransporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Email Verification - ChatApp',
      html: `
        <h2>Email Verification</h2>
        <p>Your verification code is: <strong>${code}</strong></p>
        <p>Enter this code in the app to verify your email address.</p>
        <p>This code will expire in 10 minutes.</p>
      `
    });
    return { success: true };
  } catch (error) {
    console.error('Email send error:', error);
    // For development, return the code anyway
    return { success: true, code: code };
  }
};

const sendPhoneVerification = async (phone, code) => {
  try {
    // For development/testing, log the code instead of sending
    if (!twilioClient || !TWILIO_PHONE) {
      console.log(`[SMS VERIFICATION] Code for ${phone}: ${code}`);
      return { success: true, code: code }; // Return code for testing
    }

    await twilioClient.messages.create({
      body: `Your ChatApp verification code is: ${code}. Valid for 10 minutes.`,
      from: TWILIO_PHONE,
      to: phone
    });
    return { success: true };
  } catch (error) {
    console.error('SMS send error:', error);
    // For development, return the code anyway
    return { success: true, code: code };
  }
};

module.exports = {
  generateCode,
  sendEmailVerification,
  sendPhoneVerification
};


