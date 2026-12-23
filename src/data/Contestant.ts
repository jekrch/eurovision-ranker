import { ContestId } from "./Contests";
import { ContestantVotes } from "./Vote";

export interface ContestantData {
  id: string;
  countryKey: string;
  artist: string;
  song: string;
  youtube?: string;
  /** Placement in the grand final. Undefined for entries that never reached it. */
  finalsRank?: number;
  /** Placement across the whole contest, counting semi-final eliminations. */
  contestRank?: number;
  semiFinalsRank?: number;
  /** Which semi-final the entry competed in (1 or 2), where known. */
  semiFinal?: number;
  /** Running order in the grand final, so also a sign of having qualified. */
  runningFinal?: number;
  votes?: ContestantVotes;
  year?: string;
  /** Contest the entry competed in. Missing means the traditional contest. */
  contest?: ContestId;
}

export class Contestant implements ContestantData {
  id: string;
  countryKey: string;
  artist: string;
  song: string;
  private _youtube?: string;
  finalsRank?: number;
  contestRank?: number;
  semiFinalsRank?: number;
  semiFinal?: number;
  runningFinal?: number;
  votes?: ContestantVotes;
  year?: string;
  contest?: ContestId;

  constructor(data: ContestantData) {
      this.id = data.id;
      this.countryKey = data.countryKey;
      this.artist = data.artist;
      this.song = data.song;
      this._youtube = data.youtube;
      this.finalsRank = data.finalsRank;
      this.contestRank = data.contestRank;
      this.semiFinalsRank = data.semiFinalsRank;
      this.semiFinal = data.semiFinal;
      this.runningFinal = data.runningFinal;
      this.votes = data.votes;
      this.year = data.year;
      this.contest = data.contest;
  }

  get youtube(): string | undefined {
      if (!this._youtube) {
          return undefined;
      }
      
      if (!this._youtube.includes('youtube.com') && !this._youtube.includes('youtu.be')) {
          this._youtube = `https://www.youtube.com/watch?v=${this._youtube}`;
      }
      
      return this._youtube;
  }

  set youtube(value: string | undefined) {
      this._youtube = value;
  }

  toJSON() {
    return {
      id: this.id,
      countryKey: this.countryKey,
      artist: this.artist,
      song: this.song,
      youtube: this.youtube, 
      finalsRank: this.finalsRank,
      contestRank: this.contestRank,
      semiFinalsRank: this.semiFinalsRank,
      votes: this.votes,
      year: this.year,
      ...(this.semiFinal ? { semiFinal: this.semiFinal } : {}),
      ...(this.runningFinal ? { runningFinal: this.runningFinal } : {}),
      ...(this.contest ? { contest: this.contest } : {})
    };
  }
}
  