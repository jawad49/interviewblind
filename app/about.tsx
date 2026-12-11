import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { colors, font, spacing } from '../lib/theme';

const BIASES = [
  ['Halo effect', 'One impressive detail, such as a famous university, colours how every other answer is judged.'],
  ['Affinity bias', 'We rate people more kindly when they remind us of ourselves: same school, hobby or background.'],
  ['Similarity bias', 'Candidates who look, sound or think like the existing team feel like a "better fit".'],
  ['Name and accent bias', 'Names, accents and photos can trigger assumptions about ability that have nothing to do with the answer.'],
];

const FEATURES = [
  'Hide names, photographs, gender and university during initial screening.',
  'Evaluate candidates against predefined, job-related criteria.',
  'Give every interviewer the same standardized scoring rubric.',
  'Compare scores from multiple interviewers side by side.',
  'Identify inconsistencies in interviewer ratings.',
  'Generate a bias-awareness report after identities are revealed.',
];

export default function About() {
  return (
    <Screen title="About InterviewBlind" subtitle="Fair recruitment starts with judging the answer, not the person.">
      <Card>
        <Text style={styles.h2}>The problem</Text>
        <Text style={styles.p}>
          Interviewers often form an opinion from a candidate's name, gender, university, appearance or accent before
          they have weighed what the candidate actually said. These shortcuts are usually unconscious, which makes
          them hard to notice and hard to correct.
        </Text>
        {BIASES.map(([name, text]) => (
          <Text key={name} style={styles.p}>
            <Text style={styles.bold}>{name}. </Text>
            {text}
          </Text>
        ))}
      </Card>

      <Card>
        <Text style={styles.h2}>How blind screening helps</Text>
        <Text style={styles.p}>
          During screening, interviewers only see an anonymous code such as C-2741 and the candidate's written
          answers. If an answer mentions the candidate's own name or university, that text is replaced with
          [REDACTED]. The server never sends identity details until the facilitator reveals the profiles, so they
          cannot be found by looking at the page's network traffic either.
        </Text>
        <Text style={styles.p}>
          Structured rubrics add a second layer of protection. Every interviewer scores the same job-related criteria
          on the same 1 to 5 scale, and must write a short justification for each score, so ratings are tied to
          evidence rather than impressions.
        </Text>
      </Card>

      <Card>
        <Text style={styles.h2}>What the platform does</Text>
        {FEATURES.map((f) => (
          <View key={f} style={styles.row}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.item}>{f}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={styles.h2}>The live demo</Text>
        <Text style={styles.p}>
          Three fictional candidates are scored blind. The facilitator then reveals their profiles and the panel
          scores again. The report compares the two rounds so the group can see whether knowing who the candidates
          were changed the scores, and for whom.
        </Text>
      </Card>

      <Card style={styles.disclaimer}>
        <Text style={styles.h2}>A note on the results</Text>
        <Text style={styles.p}>
          This report shows patterns, not proof. With small panels and few candidates, differences can happen by
          chance. Use it to start a conversation about evidence-based evaluation.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  p: { fontSize: font.md, color: colors.textMuted, lineHeight: 22 },
  bold: { fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', gap: spacing.sm },
  bullet: { fontSize: font.md, color: colors.primary },
  item: { flex: 1, fontSize: font.md, color: colors.textMuted, lineHeight: 22 },
  disclaimer: { backgroundColor: colors.primarySoft },
});
