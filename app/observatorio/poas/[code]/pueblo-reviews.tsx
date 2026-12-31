import { Button, Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import { reviewsForPeople } from "../../../../src/lib/community-context";

export function PuebloReviews({ people }: { people: string }) {
  const reviews = reviewsForPeople(people || "");
  if (!reviews.length) return null;

  return <Stack spacing={1} sx={{ mt: 1.4 }}>
    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Reseñas y voces públicas</Typography>
    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
      Síntesis de fuentes públicas relacionadas con el pueblo registrado. El contexto no demuestra por sí solo una afectación de este POA ni reemplaza la consulta con sus autoridades.
    </Typography>
    {reviews.map((review) => <Card key={review.id} variant="outlined" sx={{ bgcolor: "#fffefa" }}>
      <CardContent sx={{ p: "12px!important" }}>
        <Stack direction="row" spacing={0.7} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.6 }}>
          <Chip size="small" label={review.sourceType} variant="outlined" />
          <Typography variant="caption" color="text.secondary">{review.sourceDate === "s. f." ? "" : `${review.sourceDate.slice(0, 4)} · `}{review.sourceOrg}</Typography>
        </Stack>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{review.sourceTitle}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.5 }}>{review.summary}</Typography>
        <Button size="small" href={review.sourceUrl} target="_blank" rel="noreferrer" endIcon={<OpenInNewRounded/>} sx={{ mt: 0.4, px: 0 }}>
          Leer la fuente
        </Button>
      </CardContent>
    </Card>)}
  </Stack>;
}
