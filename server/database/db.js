import mongoose from 'mongoose';

const Connection = async (mongoURI) => {
  try {
    // Modern Mongoose 8 connection options
    const options = {
      maxPoolSize: 10, // Recommended connection pool size for most use-cases
      serverSelectionTimeoutMS: 5000, // 5s timeout if MongoDB server not found
      socketTimeoutMS: 45000 // Optional: close sockets after 45s of inactivity
      // DO NOT include bufferMaxEntries or bufferCommands
    };

    await mongoose.connect(mongoURI, options);

    console.log('✅ MongoDB connected successfully');

    // Handle connection events
    mongoose.connection.on('error', (error) => {
      console.error('❌ MongoDB connection error:', error);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });

  } catch (error) {
    console.error('❌ Error connecting to MongoDB:', error.message);
    throw error;
  }
};

export default Connection;
