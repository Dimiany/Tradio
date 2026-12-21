import { rpc } from "./accounts";
import type { Album } from "./catalogue";
import { parseAlbumSpares } from "./publicStatsParse";
export async function fetchAlbumSpares(album: Album) {
  return parseAlbumSpares(
    album,
    await rpc("album_spares", { p_album: album.id }),
  );
}
