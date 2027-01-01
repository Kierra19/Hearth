import type { Deck } from "@/lib/study/types";

export const SAMPLE_ID = "sample-water";

export function sampleDeck(): Deck {
  const now = Date.now();
  return {
    id: SAMPLE_ID,
    title: "The water cycle",
    subject: "Earth science",
    overview:
      "Water moves through air, ground, and living things in a closed loop. The same molecules evaporate, condense, fall, and flow again. The cycle does not create new water.",
    sourceName: "Sample desk",
    createdAt: now,
    updatedAt: now,
    sections: [
      {
        id: "sample-s1",
        heading: "Evaporation and transpiration",
        summary:
          "Liquid water becomes vapor when it gains enough energy, mostly from sunlight. Oceans supply most of that vapor. Plants add more when water leaves their leaves.",
        points: [
          "Evaporation is liquid water turning into vapor.",
          "Most evaporation comes from the oceans.",
          "Transpiration is water vapor leaving plant leaves.",
        ],
        remember: "Oceans, not puddles, do most of the evaporating.",
      },
      {
        id: "sample-s2",
        heading: "Condensation and clouds",
        summary:
          "Rising vapor cools. Cooling lets it condense into tiny liquid droplets around particles in the air. A cloud is a crowd of those droplets or ice crystals.",
        points: [
          "Condensation needs cooling.",
          "Droplets form on small particles.",
          "Clouds are droplets or ice, not vapor you can see.",
        ],
        remember: "Vapor is invisible. The cloud is the liquid or ice.",
      },
      {
        id: "sample-s3",
        heading: "Precipitation and runoff",
        summary:
          "When droplets grow heavy enough, they fall as precipitation: rain, snow, sleet, or hail. Water that flows over land into streams is runoff. Water that soaks in is infiltration.",
        points: [
          "Precipitation is water falling from clouds.",
          "Runoff travels over the surface.",
          "Infiltration is water soaking into the ground.",
        ],
        remember: "Runoff moves across the land. Infiltration goes in.",
      },
      {
        id: "sample-s4",
        heading: "Stores",
        summary:
          "Water pauses in stores: oceans, lakes, rivers, glaciers, groundwater, and living things. A store is a pause, not an exit. The loop continues when that water moves again.",
        points: [
          "A glacier is a long-term store of frozen water.",
          "Groundwater is water held in soil and rock.",
          "The cycle is closed: stores release water later.",
        ],
        remember: "A store holds water. It does not end the cycle.",
      },
    ],
    questions: [
      {
        id: "sample-q1",
        type: "mcq",
        topic: "Evaporation",
        prompt: "Where does most evaporation in the water cycle happen?",
        choices: ["Oceans", "Lakes only", "Groundwater", "Clouds"],
        answer: "Oceans",
        explanation: "Oceans hold most surface water, so they supply most of the vapor.",
      },
      {
        id: "sample-q2",
        type: "mcq",
        topic: "Transpiration",
        prompt: "What is transpiration?",
        choices: [
          "Water vapor leaving plant leaves",
          "Rain freezing into hail",
          "Water soaking into rock",
          "Clouds dropping rain",
        ],
        answer: "Water vapor leaving plant leaves",
        explanation: "Transpiration is plants releasing water vapor, mostly from leaves.",
      },
      {
        id: "sample-q3",
        type: "tf",
        topic: "Condensation",
        prompt: "Condensation is water vapor turning into liquid droplets.",
        choices: ["True", "False"],
        answer: "True",
        explanation: "Cooling vapor forms droplets, which is how clouds grow.",
      },
      {
        id: "sample-q4",
        type: "mcq",
        topic: "Condensation",
        prompt: "What has to happen before water vapor condenses into a cloud?",
        choices: ["It must warm up", "It must cool", "It must freeze solid", "It must reach the ocean"],
        answer: "It must cool",
        explanation: "Cooling lets vapor condense. Warming keeps it as vapor.",
      },
      {
        id: "sample-q5",
        type: "short",
        topic: "Precipitation",
        prompt: "What do we call water falling from clouds?",
        choices: [],
        answer: "precipitation|rain",
        explanation: "Falling water is precipitation. Rain is one form of it.",
      },
      {
        id: "sample-q6",
        type: "tf",
        topic: "Runoff",
        prompt: "Runoff is water that soaks deep underground and stays there.",
        choices: ["True", "False"],
        answer: "False",
        explanation: "Runoff flows over the surface. Water that soaks in is infiltration.",
      },
      {
        id: "sample-q7",
        type: "mcq",
        topic: "Stores",
        prompt: "Which is a store of water in the cycle?",
        choices: ["A glacier", "A gust of wind", "A thunderclap", "Sunlight"],
        answer: "A glacier",
        explanation: "Glaciers hold frozen water for a long time, then release it.",
      },
      {
        id: "sample-q8",
        type: "short",
        topic: "Evaporation",
        prompt: "Name the process that turns liquid water into vapor.",
        choices: [],
        answer: "evaporation",
        explanation: "Evaporation is the change from liquid water to vapor.",
      },
    ],
  };
}
