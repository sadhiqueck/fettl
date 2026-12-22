// The public preview and the resettable demo start with the same bills in rupees.
export const goaTrip = {
  name: "Goa weekend",
  friends: ["Maya", "Arjun", "Leela"],
  bills: [
    {
      title: "Beachside dinner",
      amount: 2400,
      payer: "Maya",
      category: "FOOD",
      daysAgo: 0,
    },
    {
      title: "Airport cab",
      amount: 1200,
      payer: "Arjun",
      category: "TRANSPORT",
      daysAgo: 1,
    },
    {
      title: "Villa booking",
      amount: 9600,
      payer: "me",
      category: "ACCOMMODATION",
      daysAgo: 3,
    },
  ],
} as const;
