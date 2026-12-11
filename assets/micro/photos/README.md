# Adding a microscopy observation

Upload a web-sized JPEG, PNG or WebP here using GitHub’s **Add file → Upload files**. Keep the full-resolution original in your photo archive. Then edit [observations.json](../observations.json) and add an object like the one below inside the array. Separate entries with commas. Once committed to main, the site publishes automatically.

    {
      "title": "Your specimen name or tentative ID",
      "date": "YYYY-MM-DD",
      "category": "Plant cells",
      "source": "Where you found the sample",
      "objective": "40× dry",
      "illumination": "Brightfield",
      "notes": "How you collected it and what you noticed.",
      "media": [
        { "type": "photo", "src": "photos/your-image.jpg", "alt": "Describe the structures visible" }
      ]
    }

Use any category, for example Plant cells or Microorganisms. Dates sort newest first. Source, objective, illumination and notes are optional. An optional `magnification` field can record total visual magnification if you used an eyepiece. For direct camera capture, record the objective.

An observation can contain several photos and videos. For a hosted MP4, add `{"type":"video","src":"https://your-host.example/clip.mp4"}` to its media. For a YouTube or other sharing page, use `{"type":"link","src":"https://your-host.example/watch/your-clip"}`. Either can have a `poster` image URL and a `caption`. Use public viewer-accessible URLs. Videos stay on the host you choose.
