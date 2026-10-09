const fs = require('fs');
const path = require('path');

const files = [
  'C:\\Users\\Hp\\.gemini\\antigravity\\brain\\43d3819a-1357-4453-9e97-b3933e51d7dc\\studyflow_dashboard_prototype_1787278127515.jpg',
  'C:\\Users\\Hp\\.gemini\\antigravity\\brain\\43d3819a-1357-4453-9e97-b3933e51d7dc\\studyflow_multiplayer_room_1787278179937.jpg',
  'C:\\Users\\Hp\\.gemini\\antigravity\\brain\\43d3819a-1357-4453-9e97-b3933e51d7dc\\studyflow_ai_tutor_1787278200223.jpg',
  'C:\\Users\\Hp\\.gemini\\antigravity\\brain\\43d3819a-1357-4453-9e97-b3933e51d7dc\\studyflow_gamified_profile_1787278217976.jpg'
];

async function upload() {
  for (const file of files) {
    const formData = new FormData();
    formData.append('reqtype', 'fileupload');
    const buffer = fs.readFileSync(file);
    const blob = new Blob([buffer]);
    formData.append('fileToUpload', blob, path.basename(file));
    
    try {
      const res = await fetch('https://catbox.moe/user/api.php', {
        method: 'POST',
        body: formData
      });
      const text = await res.text();
      console.log('Uploaded:', text);
    } catch(e) {
      console.error('Error:', e);
    }
  }
}
upload();
