// Save/load the timetable in this app's private folder (appDataFolder) on Google Drive.
// Uses CLIENT_ID, loadGapi() and authenticate() from g_cal_push.js

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_FILE_NAME = "timetable_save.json";

function setDriveStatus(text) {
  document.getElementById("gdrive_mesg").innerHTML = `<b>Status:</b> ${text} <br><br>`;
}

// Kept in memory only, so a page reload forgets it
let driveToken = null;

async function connectDrive() {
  await loadGapi();

  if (!driveToken || Date.now() >= driveToken.expiresAt) {
    // prompt "" asks for consent only the first time
    const resp = await authenticate(DRIVE_SCOPE, "");
    driveToken = {
      access_token: resp.access_token,
      expiresAt: Date.now() + (resp.expires_in - 60) * 1000 // renew a minute early
    };
  }

  // Calendar import may have replaced the client's token
  gapi.client.setToken({ access_token: driveToken.access_token });
}

// Id of the existing save file, or undefined if there is none
async function findDriveSave() {
  const res = await gapi.client.request({
    path: "/drive/v3/files",
    params: { spaces: "appDataFolder", q: `name='${DRIVE_FILE_NAME}'`, fields: "files(id)" }
  });
  return res.result.files[0]?.id;
}

async function save_to_gdrive() {
  setDriveStatus("Saving. Please wait ...");
  try {
    await connectDrive();
    let id = await findDriveSave();

    if (!id) {
      const res = await gapi.client.request({
        path: "/drive/v3/files",
        method: "POST",
        body: { name: DRIVE_FILE_NAME, parents: ["appDataFolder"] }
      });
      id = res.result.id;
    }

    await gapi.client.request({
      path: `/upload/drive/v3/files/${id}`,
      method: "PATCH",
      params: { uploadType: "media" },
      headers: { "Content-Type": "application/json" },
      body: save_data()
    });
    setDriveStatus("Successfully saved!");
  }
  catch (err) {
    console.error(err);
    driveToken = null; // sign in afresh next time, in case the token was the problem
    setDriveStatus("Failed to save!");
  }
}

async function load_from_gdrive() {
  setDriveStatus("Loading. Please wait ...");
  try {
    await connectDrive();
    const id = await findDriveSave();

    if (!id) {
      setDriveStatus("No saved timetable found in Google Drive.");
      return;
    }

    // fetch rather than gapi, so the file is decoded as UTF-8
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
      headers: { Authorization: `Bearer ${gapi.client.getToken().access_token}` }
    });
    if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);
    const saved = await res.text();

    clear_tables();
    process_saved_data(saved);
    setDriveStatus("Successfully loaded!");
  }
  catch (err) {
    console.error(err);
    driveToken = null; // sign in afresh next time, in case the token was the problem
    setDriveStatus("Failed to load!");
  }
}
