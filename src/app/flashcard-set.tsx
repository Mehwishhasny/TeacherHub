import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getMyResources, type MyResource } from "../data/myResources";

type Card = {
  question: string;
  answer: string;
  image?: string;
};

const animalImages: Record<string, string> = {
  cat: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=700",
  dog: "https://images.unsplash.com/photo-1552053831-71594a27632d?w=700",
};

function parseCards(content: string): Card[] {
  try {
    const parsed: unknown = JSON.parse(content);

    if (Array.isArray(parsed)) {
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.question === "string" &&
            typeof item.answer === "string",
        )
        .map((item) => ({
          question: item.question,
          answer: item.answer,
          image: typeof item.image === "string" ? item.image.trim() : undefined,
        }));
    }
  } catch {
    // Older saved sets may use "question — answer" on each line.
  }

  return content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s+[—–-]\s+/, 2);
      return {
        question: parts[0] ?? line,
        answer: parts[1] ?? "",
      };
    })
    .filter((card) => card.question && card.answer);
}

export default function FlashcardSetScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resourceId?: string | string[] }>();
  const resourceId = Array.isArray(params.resourceId)
    ? params.resourceId[0]
    : params.resourceId;

  const [resource, setResource] = useState<MyResource | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSet() {
        setLoading(true);

        try {
          const resources = await getMyResources();
          const found = resources.find((item) => item.id === resourceId);

          if (!active) return;

          setResource(found ?? null);
          setCards(
            found && found.type === "Flashcards"
              ? parseCards(found.content)
              : [],
          );
          setIndex(0);
          setFlipped(false);
        } catch {
          if (active) {
            setResource(null);
            setCards([]);
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      loadSet();

      return () => {
        active = false;
      };
    }, [resourceId]),
  );

  const currentCard = cards[index];
  const isMath = resource?.subject === "Mathematics";

  const lowerQuestion = currentCard?.question.toLowerCase() ?? "";
  const animalKey = Object.keys(animalImages).find((animal) =>
    lowerQuestion.includes(animal),
  );
  const animalImage =
    currentCard?.image?.trim() ||
    (!isMath && animalKey ? animalImages[animalKey] : undefined);

  function goToCard(nextIndex: number) {
    setIndex(nextIndex);
    setFlipped(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace("/my-resources" as never)}
        >
          <Text style={styles.backText}>‹ My Resources</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2563B5"
            style={styles.loader}
          />
        ) : !resource ? (
          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>Set not found</Text>
            <Text style={styles.messageText}>
              Go back to My Resources and open a saved flashcard set.
            </Text>
          </View>
        ) : cards.length === 0 ? (
          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>{resource.title}</Text>
            <Text style={styles.messageText}>
              This set has no readable flashcards. Open the Flashcard Maker to
              create and save a new set.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.heading}>{resource.title}</Text>
            <Text style={styles.subtitle}>
              {resource.subject} · {resource.level ? `${resource.level} · ` : ""}Card {index + 1} of {cards.length}
            </Text>

            <TouchableOpacity
              activeOpacity={0.9}
              style={[
                styles.flashcard,
                isMath && styles.mathFlashcard,
                flipped && styles.answerFlashcard,
              ]}
              onPress={() => setFlipped((value) => !value)}
            >
              {animalImage && (
                <Image
                  source={{ uri: animalImage }}
                  style={styles.animalImage}
                  resizeMode="contain"
                />
              )}

              <Text style={styles.sideLabel}>
                {flipped ? "ANSWER" : "QUESTION"}
              </Text>

              <Text
                style={[
                  styles.cardText,
                  isMath && styles.mathCardText,
                  flipped && styles.answerText,
                ]}
              >
                {flipped ? currentCard.answer : currentCard.question}
              </Text>

              <Text style={styles.tapHint}>Tap card to flip</Text>
            </TouchableOpacity>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${((index + 1) / cards.length) * 100}%` },
                ]}
              />
            </View>

            <View style={styles.navigation}>
              <TouchableOpacity
                style={[styles.navButton, index === 0 && styles.navDisabled]}
                disabled={index === 0}
                onPress={() => goToCard(index - 1)}
              >
                <Text style={styles.navText}>‹ Previous</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.navButton,
                  index === cards.length - 1 && styles.navDisabled,
                ]}
                disabled={index === cards.length - 1}
                onPress={() => goToCard(index + 1)}
              >
                <Text style={styles.navText}>Next ›</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.flipButton}
              onPress={() => setFlipped((value) => !value)}
            >
              <Text style={styles.flipButtonText}>
                {flipped ? "Show Question" : "Reveal Answer"}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3F7FC" },
  container: { padding: 20, paddingBottom: 40, flexGrow: 1, width: "100%", maxWidth: 960, alignSelf: "center" },
  backButton: { alignSelf: "flex-start", paddingVertical: 8, marginBottom: 14 },
  backText: { color: "#2563B5", fontSize: 15, fontWeight: "700" },
  heading: { fontSize: 25, fontWeight: "800", color: "#193553" },
  subtitle: { color: "#526780", fontSize: 14, marginTop: 7, marginBottom: 22 },
  loader: { marginTop: 50 },
  messageBox: {
    padding: 22,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    marginTop: 20,
  },
  messageTitle: { color: "#193553", fontSize: 19, fontWeight: "800" },
  messageText: { color: "#526780", fontSize: 14, lineHeight: 21, marginTop: 8 },
  flashcard: {
    minHeight: 340,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#D9E5F2",
    shadowColor: "#193553",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  mathFlashcard: { backgroundColor: "#F3F7FC", borderColor: "#AFC9E9" },
  answerFlashcard: { backgroundColor: "#E3EEFC", borderColor: "#AFC9E9" },
  animalImage: {
    width: "100%",
    height: 170,
    borderRadius: 15,
    marginBottom: 20,
  },
  sideLabel: {
    color: "#526780",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 14,
  },
  cardText: {
    color: "#193553",
    fontSize: 25,
    lineHeight: 34,
    textAlign: "center",
    fontWeight: "800",
  },
  mathCardText: { color: "#2563B5", fontSize: 32 },
  answerText: { color: "#2563B5" },
  tapHint: { color: "#526780", fontSize: 12, marginTop: 25 },
  progressTrack: {
    height: 6,
    backgroundColor: "#D9E5F2",
    borderRadius: 5,
    marginTop: 24,
    overflow: "hidden",
  },
  progressFill: { height: 6, backgroundColor: "#2563B5", borderRadius: 5 },
  navigation: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 20,
  },
  navButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D9E5F2",
    alignItems: "center",
  },
  navDisabled: { opacity: 0.4 },
  navText: { color: "#2563B5", fontSize: 14, fontWeight: "800" },
  flipButton: {
    backgroundColor: "#2563B5",
    borderRadius: 13,
    padding: 16,
    alignItems: "center",
    marginTop: 12,
  },
  flipButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
});
