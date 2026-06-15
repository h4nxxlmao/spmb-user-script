// ==UserScript==
// @name         spmb monitor
// @namespace    local
// @version      3.0
// @description  monitor your spmb ranking and send updates to discord
// @match        https://spmb.jatengprov.go.id/*
// @grant        GM_notification
// ==/UserScript==

(function () {
  "use strict";

  const registration_number = "your-registration-number"; //JANGAN LUPA DIGANTI
  const student_name = "your-name"; //JANGAN LUPA DIGANTI
  const discord_webhook = "your-discord-webhook"; //JANGAN LUPA DIGANTI

  const refresh_interval = 11 * 60 * 1000;

  async function send_webhook(rank, score, previous_rank = null) {
    const rank_changed = previous_rank !== null && previous_rank !== rank;

    const embed = {
      title: rank_changed ? "rank changed" : "spmb check",
      description: rank_changed
        ? `rank moved from **${previous_rank}** to **${rank}**`
        : `current rank: **${rank}**`,
      fields: [
        {
          name: "student",
          value: student_name,
        },
        {
          name: "registration",
          value: registration_number,
        },
        {
          name: "rank",
          value: String(rank),
          inline: true,
        },
        {
          name: "score",
          value: score || "unknown",
          inline: true,
        },
      ],
      timestamp: new Date().toISOString(),
    };

    try {
      const response = await fetch(discord_webhook, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          embeds: [embed],
        }),
      });

      console.log("[spmb] webhook sent:", response.status);
    } catch (error) {
      console.error("[spmb] webhook failed:", error);
    }
  }

  function get_student_data() {
    const rows = document.querySelectorAll("table tbody tr");

    for (const row of rows) {
      if (!row.innerText.includes(registration_number)) {
        continue;
      }

      const cells = row.querySelectorAll("td");

      return {
        rank: cells[0]?.innerText.trim(),
        score: cells[3]?.innerText.trim() || "unknown",
      };
    }

    return null;
  }

  async function check_rank() {
    const student = get_student_data();

    if (!student) {
      console.log("[spmb] student not found");
      setTimeout(check_rank, 5000);
      return;
    }

    console.log("[spmb] current data:", student);

    const previous_rank = localStorage.getItem("spmb_last_rank");

    await send_webhook(student.rank, student.score, previous_rank);

    if (previous_rank && previous_rank !== student.rank) {
      if (Notification.permission === "granted") {
        new Notification("spmb rank changed", {
          body: `${previous_rank} → ${student.rank}`,
        });
      }

      GM_notification({
        title: "spmb rank changed",
        text: `${previous_rank} → ${student.rank}`,
        timeout: 15000,
      });
    }

    localStorage.setItem("spmb_last_rank", student.rank);

    console.log("[spmb] refreshing in 11 minutes");

    setTimeout(() => {
      location.reload();
    }, refresh_interval);
  }

  Notification.requestPermission();

  const page_check = setInterval(() => {
    if (
      document.body &&
      document.body.innerText.includes(registration_number)
    ) {
      clearInterval(page_check);

      console.log("[spmb] data loaded");

      check_rank();
      return;
    }

    if (document.querySelector(".cf-turnstile")) {
      console.log("[spmb] waiting for turnstile");
    }
  }, 1000);
})();
