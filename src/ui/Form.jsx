import styled from "styled-components";
import { GRID } from "../grid";

/** Two columns: each direct child is a stack of fields. */
const Form = styled.form`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2rem clamp(2rem, 4vw, 4rem);

  > div {
    display: grid;
    align-content: start;
    gap: 1.75rem;
  }

  @media ${GRID.MEDIA_MOBILE} { grid-template-columns: minmax(0, 1fr); }
`;

export default Form;
