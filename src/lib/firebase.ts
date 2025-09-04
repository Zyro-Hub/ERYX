import { initializeApp, getApp, getApps } from "firebase/app";
import { getDatabase } from "firebase/database";

// IMPORTANT: Replace with your Firebase project configuration.
// You can find this in your Firebase project settings.
const firebaseConfig = {
  apiKey: "AIzaSyDmyFzYe9lYRgIAtsU0f2AZWLTztNPTPjE",
  authDomain: "project-store-44fff.firebaseapp.com",
  databaseURL: "https://project-store-44fff-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "project-store-44fff",
  storageBucket: "project-store-44fff.firebasestorage.app",
  messagingSenderId: "711461666990",
  appId: "1:711461666990:web:951ba33b6e61ed77736d3f",
  measurementId: "G-R99SHQ47E1"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const database = getDatabase(app);

export { app, database };
