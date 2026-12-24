import type { NotificationEvent } from "./notificationParse";

// {name} is the other collector. Scheduled events name them too.
// Greek phrasing avoids gendered articles, since usernames say nothing about gender.
const events = {
  en: {
    proposed: "{name} sent you a trade proposal",
    accepted: "{name} accepted your trade",
    rejected: "{name} declined your proposal",
    withdrawn: "{name} withdrew their proposal",
    cancel_requested: "{name} asked to cancel your trade",
    cancelled: "Your trade with {name} was cancelled",
    confirmed: "{name} confirmed the handover",
    completed: "Your trade with {name} is complete",
    expired: "Your proposal with {name} expired",
    reported: "A report was filed on your trade with {name}",
    friend_request: "{name} wants to be friends",
    friend_accepted: "{name} accepted your friend request",
  },
  el: {
    proposed: "Νέα πρόταση ανταλλαγής από {name}",
    accepted: "Αποδοχή ανταλλαγής από {name}",
    rejected: "Απόρριψη πρότασης από {name}",
    withdrawn: "Απόσυρση πρότασης από {name}",
    cancel_requested: "Αίτημα ακύρωσης από {name}",
    cancelled: "Η ανταλλαγή με {name} ακυρώθηκε",
    confirmed: "Επιβεβαίωση παράδοσης από {name}",
    completed: "Η ανταλλαγή με {name} ολοκληρώθηκε",
    expired: "Η πρόταση με {name} έληξε",
    reported: "Αναφορά για την ανταλλαγή με {name}",
    friend_request: "Αίτημα φιλίας από {name}",
    friend_accepted: "Αποδοχή αιτήματος φιλίας από {name}",
  },
} satisfies Record<"en" | "el", Record<NotificationEvent, string>>;

export const notificationCopy = {
  en: {
    events: events.en,
    title: "Notifications",
    open: (n: number) => (n ? `Notifications, ${n} unread` : "Notifications"),
    empty: "No notifications yet",
    emptyTip: "Trade proposals, answers and friend requests will show up here.",
    unknown: "a deleted collector",
    markRead: "Mark all as read",
    unread: "Unread",
    now: "now",
    minutes: (n: number) => `${n} min`,
    hours: (n: number) => `${n} h`,
    days: (n: number) => `${n} d`,
  },
  el: {
    events: events.el,
    title: "Ειδοποιήσεις",
    open: (n: number) => (n ? `Ειδοποιήσεις, ${n} αδιάβαστες` : "Ειδοποιήσεις"),
    empty: "Δεν έχεις ειδοποιήσεις",
    emptyTip:
      "Εδώ θα βλέπεις προτάσεις ανταλλαγών, απαντήσεις και αιτήματα φιλίας.",
    unknown: "διαγραμμένος συλλέκτης",
    markRead: "Σήμανση όλων ως αναγνωσμένων",
    unread: "Αδιάβαστη",
    now: "τώρα",
    minutes: (n: number) => (n === 1 ? "1 λεπτό" : `${n} λεπτά`),
    hours: (n: number) => `${n} ώρ.`,
    days: (n: number) => `${n} μέρ.`,
  },
};

export function ago(
  t: (typeof notificationCopy)["en"],
  createdAt: string,
  now = Date.now(),
) {
  const minutes = Math.max(
    0,
    Math.floor((now - Date.parse(createdAt)) / 60000),
  );
  if (minutes < 1) return t.now;
  if (minutes < 60) return t.minutes(minutes);
  if (minutes < 60 * 24) return t.hours(Math.floor(minutes / 60));
  return t.days(Math.floor(minutes / (60 * 24)));
}
