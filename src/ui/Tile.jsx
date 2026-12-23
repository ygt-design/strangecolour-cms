import styled from "styled-components";

/**
 * A picture with its controls tucked away: they appear on hover, keyboard focus
 * or selection, and always on touch screens.
 */
const Controls = styled.div`
  position: absolute;
  inset: auto 0.5rem 0.5rem;
  display: flex;
  gap: 0.35rem;
`;

const Select = styled.div`
  position: absolute;
  top: 0.5rem;
  left: 0.5rem;
`;

const Box = styled.article`
  position: relative;
  min-width: 0;
  opacity: ${(p) => (p.$dragging ? 0.35 : 1)};
  cursor: ${(p) => (p.draggable ? "grab" : "default")};

  &:active { cursor: ${(p) => (p.draggable ? "grabbing" : "default")}; }

  .media {
    position: relative;
    border-radius: var(--radius);
    outline: ${(p) => (p.$selected ? "2px solid var(--green)" : "none")};
    outline-offset: 2px;
  }

  @media (hover: hover) {
    &:not(:hover):not(:focus-within) .reveal {
      opacity: ${(p) => (p.$selected ? 1 : 0)};
    }
  }
`;

const Caption = styled.div`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 1.5rem;
  margin-top: 0.4rem;

  > :first-child {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export default function Tile({ media, controls, select, caption, captionControls, children, dragging, selected, ...rest }) {
  return (
    <Box $dragging={dragging} $selected={selected} {...rest}>
      <div className="media">
        {media}
        {select && <Select className="reveal">{select}</Select>}
        {controls && <Controls className="reveal">{controls}</Controls>}
      </div>
      <Caption>
        <span title={caption}>{caption}</span>
        {captionControls && <span className="reveal">{captionControls}</span>}
      </Caption>
      {children}
    </Box>
  );
}
