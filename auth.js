/* ============================================================
   auth.js  —  GoGrocer Firebase Authentication
   ============================================================
   SETUP REQUIRED:
   Replace the firebaseConfig object below with your own project
   credentials from the Firebase Console.
   See README.md → "Firebase Setup" for step-by-step instructions.
   ============================================================ */

/* ── Firebase SDK (loaded from CDN in HTML via <script type="module">) ── */

import { initializeApp }        from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth,
         GoogleAuthProvider,
         signInWithPopup,
         signOut,
         onAuthStateChanged }   from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore,
         doc,
         setDoc,
         getDoc,
         collection,
         addDoc,
         query,
         where,
         orderBy,
         getDocs }              from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ============================================================
   FIREBASE CONFIGURATION
   ⚠️  Replace these placeholder values with your real credentials
       from Firebase Console → Project Settings → Your Apps.
   ⚠️  NEVER commit real credentials to a public repository.
       Use environment variables or a .env file.
   ============================================================ */
const firebaseConfig = {
    apiKey:            "AIzaSyDm-Py4WU1E26I9ZBKE270YPS7pW8XeLgA",
    authDomain:        "gogrocer-195c8.firebaseapp.com",
    projectId:         "gogrocer-195c8",
    storageBucket:     "gogrocer-195c8.firebasestorage.app",
    messagingSenderId: "794423804023",
    appId:             "1:794423804023:web:84d7ee1abc5a16eddec672",
    measurementId:     "G-ZBQTKBB2HE"
};

/* ── Initialize Firebase ── */
const app      = initializeApp(firebaseConfig);
const auth     = getAuth(app);
const db       = getFirestore(app);
const provider = new GoogleAuthProvider();

/* Force account-chooser prompt every time so multi-account users can switch */
provider.setCustomParameters({ prompt: "select_account" });

/* ============================================================
   AUTH HELPERS — exported for use in other scripts
   ============================================================ */

/**
 * Sign in with Google popup.
 * Creates a Firestore user document on first sign-in.
 */
async function signInWithGoogle() {
    const result  = await signInWithPopup(auth, provider);
    const user    = result.user;
    await upsertUserProfile(user);
    return user;
}

/**
 * Sign out the current user.
 */
async function signOutUser() {
    await signOut(auth);
}

/**
 * Create or update the user's Firestore profile document.
 * Uses merge: true so existing data is never overwritten.
 */
async function upsertUserProfile(user) {
    const ref = doc(db, "users", user.uid);
    const existing = await getDoc(ref);

    if (!existing.exists()) {
        // First-time registration
        await setDoc(ref, {
            uid:         user.uid,
            displayName: user.displayName || "",
            email:       user.email       || "",
            photoURL:    user.photoURL    || "",
            createdAt:   new Date().toISOString(),
            lastLoginAt: new Date().toISOString()
        });
    } else {
        // Returning user — update last login only
        await setDoc(ref, {
            lastLoginAt: new Date().toISOString(),
            displayName: user.displayName || existing.data().displayName,
            photoURL:    user.photoURL    || existing.data().photoURL
        }, { merge: true });
    }
}

/**
 * Save a completed order to Firestore under the authenticated user.
 * @param {object} order  The order object from cart.js
 * @param {string} uid    The user's Firebase UID
 */
async function saveOrderToFirestore(order, uid) {
    if (!uid) return null;
    const ref = await addDoc(collection(db, "orders"), {
        ...order,
        uid,
        savedAt: new Date().toISOString()
    });
    return ref.id;
}

/**
 * Fetch all orders for a given user, most recent first.
 * @param {string} uid
 */
async function getUserOrders(uid) {
    if (!uid) return [];
    // Note: combining where() + orderBy() on different fields requires a
    // composite Firestore index. To avoid that deployment dependency,
    // we query by uid only and sort client-side instead.
    const q    = query(
        collection(db, "orders"),
        where("uid", "==", uid)
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }));
    // Sort most-recent first (createdAt ISO string sorts lexicographically)
    docs.sort(function (a, b) {
        const ta = a.createdAt || a.savedAt || "";
        const tb = b.createdAt || b.savedAt || "";
        return tb.localeCompare(ta);
    });
    return docs;
}

/**
 * Returns the currently signed-in user, or null.
 */
function getCurrentUser() {
    return auth.currentUser;
}

/**
 * Subscribe to auth state changes.
 * callback(user) — user is null when signed out.
 */
function onAuthChange(callback) {
    return onAuthStateChanged(auth, callback);
}

/* ============================================================
   PROTECTED PAGE GUARD
   Call this at the top of any page that requires login.
   If the user is not authenticated, they are redirected to login.html.
   ============================================================ */
function requireAuth(onAuthReady) {
    return onAuthStateChanged(auth, function (user) {
        if (!user) {
            window.location.replace("login.html");
        } else {
            if (typeof onAuthReady === "function") onAuthReady(user);
        }
    });
}

/* ============================================================
   NAV BAR USER DISPLAY
   Renders the user's name, photo and logout button in
   .nav-user-area elements (present in index.html and cart.html).
   ============================================================ */
function mountNavUser(user) {
    const area = document.getElementById("nav-user-area");
    if (!area) return;

    const name  = user.displayName ? user.displayName.split(" ")[0] : "Account";
    const photo = user.photoURL || "";

    area.innerHTML =
        '<div class="nav-user">' +
            (photo
                ? '<img class="nav-user__photo" src="' + photo + '" alt="' + name + '" referrerpolicy="no-referrer">'
                : '<span class="nav-user__initials">' + name.charAt(0).toUpperCase() + '</span>'
            ) +
            '<a href="account.html" class="nav-user__name">' + name + '</a>' +
            '<button id="logout-btn" class="nav-logout-btn" title="Sign out">Log out</button>' +
        '</div>';

    document.getElementById("logout-btn").addEventListener("click", async function () {
        await signOutUser();
        window.location.replace("login.html");
    });
}

/* ============================================================
   EXPORTS  —  available to any <script type="module"> that imports this file
   ============================================================ */
export {
    auth,
    db,
    signInWithGoogle,
    signOutUser,
    upsertUserProfile,
    saveOrderToFirestore,
    getUserOrders,
    getCurrentUser,
    onAuthChange,
    requireAuth,
    mountNavUser
};
